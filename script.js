(function () {
  "use strict";

  const PICSUM_MAX_ID = 1085;
  const FETCH_RETRIES = 4;

  const $ = (id) => document.getElementById(id);

  const el = {
    image: $("randomImage"),
    skeleton: $("skeleton"),
    regenBtn: $("regenerateBtn"),
    aboutBtn: $("aboutBtn"),
    downloadBtn: $("downloadBtn"),
    whatsappBtn: $("whatsappBtn"),
    instagramBtn: $("instagramBtn"),
    tiktokBtn: $("tiktokBtn"),
    captionId: $("captionId"),
    captionAuthor: $("captionAuthor"),
    issueNo: $("issueNo"),
    toast: $("toast"),
    modal: $("modal"),
    modalThumb: $("modalThumb"),
    dataAuthor: $("dataAuthor"),
    dataSource: $("dataSource"),
    dataDims: $("dataDims"),
    dataRef: $("dataRef"),
    dataCaptured: $("dataCaptured"),
    aiBlock: $("aiBlock"),
    aiTag: $("aiTag"),
    aiQuote: $("aiQuote"),
    aiList: $("aiList"),
    aiLoadingMsg: $("aiLoadingMsg"),
    aiRetry: $("aiRetry"),
  };

  const state = {
    currentImageUrl: "",
    currentImageId: null,
    currentMeta: null,
    currentTimestamp: null,
    imageCount: 0,
    cachedFile: null,
    isLoading: false,
    modelInstance: null,
    modelLoading: null,
    lastAnalyzedId: null,
    lastResult: null,
  };

  function pad(n, len) {
    return String(n).padStart(len, "0");
  }

  function showToast(message, duration) {
    duration = duration || 2800;
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(el.toast._t);
    el.toast._t = setTimeout(() => el.toast.classList.remove("show"), duration);
  }

  function formatTimestamp(date) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const d = date || new Date();
    const day = pad(d.getDate(), 2);
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    const h = pad(d.getHours(), 2);
    const m = pad(d.getMinutes(), 2);
    return `${day} ${month} ${year}, ${h}:${m}`;
  }

  function randomId() {
    return Math.floor(Math.random() * PICSUM_MAX_ID);
  }

  async function fetchMeta(id) {
    const res = await fetch(`https://picsum.photos/id/${id}/info`, { mode: "cors" });
    if (!res.ok) throw new Error("meta fetch failed");
    return res.json();
  }

  function preloadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image load failed"));
      img.src = url;
    });
  }

  async function pickValidImage() {
    for (let attempt = 0; attempt < FETCH_RETRIES; attempt++) {
      const id = randomId();
      try {
        const meta = await fetchMeta(id);
        const url = `https://picsum.photos/id/${id}/1200/1500`;
        await preloadImage(url);
        return { id, meta, url };
      } catch (err) {
        continue;
      }
    }
    throw new Error("Couldn't find a working image");
  }

  function updateCaption(id, meta) {
    el.captionId.textContent = pad(id, 4);
    el.captionAuthor.textContent = meta && meta.author ? meta.author : "Unknown";
  }

  async function generateRandomImage() {
    if (state.isLoading) return;
    state.isLoading = true;
    state.cachedFile = null;

    el.skeleton.classList.remove("hidden");
    el.image.classList.remove("loaded");
    el.regenBtn.classList.add("spinning");

    try {
      const result = await pickValidImage();
      el.image.src = result.url;
      state.currentImageUrl = result.url;
      state.currentImageId = result.id;
      state.currentMeta = result.meta;
      state.currentTimestamp = new Date();
      state.imageCount += 1;
      el.issueNo.textContent = pad(state.imageCount, 3);
      updateCaption(result.id, result.meta);

      requestAnimationFrame(() => {
        el.image.classList.add("loaded");
        el.skeleton.classList.add("hidden");
      });
    } catch (err) {
      el.skeleton.classList.add("hidden");
      showToast("Couldn't load image. Try again.");
    } finally {
      setTimeout(() => el.regenBtn.classList.remove("spinning"), 700);
      state.isLoading = false;
    }
  }

  async function getImageAsFile() {
    if (state.cachedFile) return state.cachedFile;
    try {
      const res = await fetch(state.currentImageUrl, { mode: "cors" });
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      const id = state.currentImageId || "image";
      state.cachedFile = new File([blob], `found-${id}.jpg`, { type: blob.type || "image/jpeg" });
      return state.cachedFile;
    } catch (err) {
      return null;
    }
  }

  function downloadImage() {
    const link = document.createElement("a");
    link.href = state.currentImageUrl;
    link.download = `found-${state.currentImageId || "image"}.jpg`;
    link.target = "_blank";
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function tryNativeShare(text) {
    if (!navigator.share) return false;
    try {
      const file = await getImageAsFile();
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "A random image",
          text: text || "Look what I found."
        });
        return true;
      }
      if (navigator.canShare && navigator.canShare({ url: state.currentImageUrl })) {
        await navigator.share({
          title: "A random image",
          text: text || "Look what I found.",
          url: state.currentImageUrl
        });
        return true;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return true;
    }
    return false;
  }

  async function shareToWhatsApp() {
    const shared = await tryNativeShare("Look what I found:");
    if (shared) return;
    const message = encodeURIComponent(`Look what I found: ${state.currentImageUrl}`);
    window.open(`https://wa.me/?text=${message}`, "_blank", "noopener");
  }

  async function shareToInstagram() {
    const shared = await tryNativeShare("Look what I found.");
    if (shared) return;
    downloadImage();
    showToast("Saved — opening Instagram");
    setTimeout(() => {
      const isMobile = /iphone|ipad|android/i.test(navigator.userAgent);
      const url = isMobile ? "instagram://library" : "https://www.instagram.com/";
      window.open(url, "_blank", "noopener");
    }, 600);
  }

  async function shareToTikTok() {
    const shared = await tryNativeShare("Look what I found.");
    if (shared) return;
    downloadImage();
    showToast("Saved — opening TikTok");
    setTimeout(() => {
      const isMobile = /iphone|ipad|android/i.test(navigator.userAgent);
      const url = isMobile ? "snssdk1233://" : "https://www.tiktok.com/upload";
      window.open(url, "_blank", "noopener");
    }, 600);
  }

  function setAiState(stateName) {
    el.aiBlock.dataset.state = stateName;
  }

  function setAiTag(text) {
    el.aiTag.textContent = text;
  }

  async function ensureModel() {
    if (state.modelInstance) return state.modelInstance;
    if (state.modelLoading) return state.modelLoading;
    if (typeof mobilenet === "undefined" || typeof tf === "undefined") {
      throw new Error("vision library unavailable");
    }
    state.modelLoading = (async () => {
      const model = await mobilenet.load({ version: 2, alpha: 1.0 });
      state.modelInstance = model;
      state.modelLoading = null;
      return model;
    })();
    return state.modelLoading;
  }

  function cleanLabel(raw) {
    return raw.split(",")[0].trim().toLowerCase();
  }

  function aOrAn(word) {
    return /^[aeiou]/i.test(word) ? "an" : "a";
  }

  function craftSentence(preds) {
    const top = preds[0];
    const topLabel = cleanLabel(top.className);
    const confidence = top.probability;
    const others = preds
      .slice(1, 4)
      .filter((p) => p.probability > 0.03)
      .map((p) => cleanLabel(p.className))
      .filter((label, i, arr) => arr.indexOf(label) === i && label !== topLabel);

    if (confidence >= 0.55) {
      let s = `Looks like ${aOrAn(topLabel)} ${topLabel}.`;
      if (others.length) {
        s += ` Possibly also ${others.slice(0, 2).join(" or ")}.`;
      }
      return s;
    }
    if (confidence >= 0.22) {
      let s = `Probably ${aOrAn(topLabel)} ${topLabel}`;
      if (others.length) {
        s += `, though it could be ${others[0]}`;
      }
      return s + ".";
    }
    let s = `Hard to tell — best guess is ${aOrAn(topLabel)} ${topLabel}.`;
    if (others.length) {
      s += ` Could also be ${others.slice(0, 2).join(" or ")}.`;
    }
    return s;
  }

  function renderResult(preds) {
    const sentence = craftSentence(preds);
    el.aiQuote.textContent = sentence;
    el.aiList.innerHTML = "";
    const top = preds.slice(0, 4);
    const maxProb = top[0].probability;
    top.forEach((p) => {
      const li = document.createElement("li");
      const labelSpan = document.createElement("span");
      labelSpan.className = "label";
      labelSpan.textContent = cleanLabel(p.className);
      const pctWrap = document.createElement("span");
      pctWrap.className = "pct";
      const bar = document.createElement("span");
      bar.className = "bar";
      bar.style.setProperty("--p", (p.probability / maxProb).toFixed(3));
      const pctText = document.createElement("span");
      pctText.textContent = `${Math.round(p.probability * 100)}%`;
      pctWrap.appendChild(bar);
      pctWrap.appendChild(pctText);
      li.appendChild(labelSpan);
      li.appendChild(pctWrap);
      el.aiList.appendChild(li);
    });
  }

  async function analyzeImage() {
    if (!state.currentImageId) return;

    if (state.lastAnalyzedId === state.currentImageId && state.lastResult) {
      renderResult(state.lastResult);
      setAiState("done");
      return;
    }

    setAiState("loading");
    el.aiLoadingMsg.textContent = state.modelInstance ? "Reading the image…" : "Loading vision model (first time)…";
    setAiTag(state.modelInstance ? "on-device" : "downloading");

    try {
      const model = await ensureModel();
      setAiTag("on-device");
      el.aiLoadingMsg.textContent = "Reading the image…";

      if (!el.image.complete || el.image.naturalWidth === 0) {
        await new Promise((resolve, reject) => {
          el.image.addEventListener("load", resolve, { once: true });
          el.image.addEventListener("error", reject, { once: true });
        });
      }

      const preds = await model.classify(el.image, 5);
      state.lastAnalyzedId = state.currentImageId;
      state.lastResult = preds;
      renderResult(preds);
      setAiState("done");
    } catch (err) {
      setAiState("error");
      setAiTag("unavailable");
    }
  }

  function fillModalMeta() {
    const meta = state.currentMeta;
    if (!meta) return;
    el.dataAuthor.textContent = meta.author || "Unknown";

    el.dataSource.innerHTML = "";
    if (meta.url) {
      const link = document.createElement("a");
      link.href = meta.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Unsplash";
      el.dataSource.appendChild(link);
    } else {
      el.dataSource.textContent = "—";
    }

    el.dataDims.textContent = meta.width && meta.height ? `${meta.width} × ${meta.height} px` : "—";

    el.dataRef.innerHTML = "";
    const refLink = document.createElement("a");
    refLink.href = `https://picsum.photos/id/${meta.id}/info`;
    refLink.target = "_blank";
    refLink.rel = "noopener";
    refLink.textContent = `picsum №${pad(meta.id, 4)}`;
    el.dataRef.appendChild(refLink);

    el.dataCaptured.textContent = state.currentTimestamp ? formatTimestamp(state.currentTimestamp) : "—";

    el.modalThumb.src = state.currentImageUrl;
    el.modalThumb.alt = `Photograph by ${meta.author || "unknown"}`;
  }

  function openModal() {
    if (!state.currentImageId) {
      showToast("Wait for the image to load.");
      return;
    }
    fillModalMeta();
    el.modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    setTimeout(() => analyzeImage(), 250);
  }

  function closeModal() {
    el.modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  el.regenBtn.addEventListener("click", generateRandomImage);

  el.downloadBtn.addEventListener("click", () => {
    if (!state.currentImageUrl) return;
    downloadImage();
    showToast("Saved to your device");
  });

  el.aboutBtn.addEventListener("click", openModal);

  el.modal.querySelectorAll("[data-close]").forEach((node) => {
    node.addEventListener("click", closeModal);
  });

  el.aiRetry.addEventListener("click", () => {
    state.lastAnalyzedId = null;
    analyzeImage();
  });

  el.whatsappBtn.addEventListener("click", shareToWhatsApp);
  el.instagramBtn.addEventListener("click", shareToInstagram);
  el.tiktokBtn.addEventListener("click", shareToTikTok);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && el.modal.getAttribute("aria-hidden") === "false") {
      closeModal();
      return;
    }
    if ((e.key === " " || e.key === "Enter") && document.activeElement === document.body) {
      e.preventDefault();
      generateRandomImage();
    }
  });

  let touchStartY = 0;
  const sheet = document.querySelector(".modal__sheet");
  if (sheet) {
    sheet.addEventListener("touchstart", (e) => {
      if (e.target.closest(".modal__body") && sheet.querySelector(".modal__body").scrollTop > 0) return;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    sheet.addEventListener("touchmove", (e) => {
      const dy = e.touches[0].clientY - touchStartY;
      if (dy > 80 && !e.target.closest(".modal__body")) {
        closeModal();
      }
    }, { passive: true });
  }

  generateRandomImage();

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => {
      ensureModel().catch(() => {});
    }, { timeout: 6000 });
  } else {
    setTimeout(() => ensureModel().catch(() => {}), 4000);
  }
})();
