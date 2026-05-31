(function () {
  "use strict";

  const imageEl = document.getElementById("randomImage");
  const loaderEl = document.getElementById("loader");
  const regenBtn = document.getElementById("regenerateBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const whatsappBtn = document.getElementById("whatsappBtn");
  const instagramBtn = document.getElementById("instagramBtn");
  const tiktokBtn = document.getElementById("tiktokBtn");
  const captionEl = document.getElementById("captionText");
  const issueNoEl = document.getElementById("issueNo");
  const toastEl = document.getElementById("toast");

  let currentImageUrl = "";
  let currentSeed = "";
  let imageCount = 0;
  let cachedFile = null;
  let isLoading = false;

  function pad(n, len) {
    return String(n).padStart(len, "0");
  }

  function randomSeed() {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let s = "";
    for (let i = 0; i < 10; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  }

  function formatCaption(seed) {
    const now = new Date();
    const ts = now.toISOString().split("T")[0];
    const time = now.toTimeString().slice(0, 5);
    return `Specimen #${seed.slice(0, 6)} · captured ${ts} · ${time}`;
  }

  function showToast(message, duration) {
    duration = duration || 3200;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove("show"), duration);
  }

  function generateRandomImage() {
    if (isLoading) return;
    isLoading = true;
    cachedFile = null;

    loaderEl.classList.remove("hidden");
    imageEl.classList.remove("loaded");
    regenBtn.classList.add("spinning");

    const seed = randomSeed();
    const width = 1200;
    const height = 900;
    const url = `https://picsum.photos/seed/${seed}/${width}/${height}`;

    const tempImg = new Image();
    tempImg.onload = () => {
      imageEl.src = url;
      currentImageUrl = url;
      currentSeed = seed;
      imageCount += 1;
      issueNoEl.textContent = pad(imageCount, 3);
      captionEl.textContent = formatCaption(seed);
      requestAnimationFrame(() => {
        imageEl.classList.add("loaded");
        loaderEl.classList.add("hidden");
      });
      setTimeout(() => regenBtn.classList.remove("spinning"), 600);
      isLoading = false;
    };
    tempImg.onerror = () => {
      loaderEl.classList.add("hidden");
      regenBtn.classList.remove("spinning");
      showToast("Couldn't load image. Try again.");
      isLoading = false;
    };
    tempImg.src = url;
  }

  async function getImageAsFile() {
    if (cachedFile) return cachedFile;
    try {
      const response = await fetch(currentImageUrl, { mode: "cors" });
      if (!response.ok) throw new Error("Fetch failed");
      const blob = await response.blob();
      cachedFile = new File([blob], `found-${currentSeed}.jpg`, { type: blob.type || "image/jpeg" });
      return cachedFile;
    } catch (err) {
      return null;
    }
  }

  function downloadImage() {
    const link = document.createElement("a");
    link.href = currentImageUrl;
    link.download = `found-${currentSeed}.jpg`;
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
      if (navigator.canShare && navigator.canShare({ url: currentImageUrl })) {
        await navigator.share({
          title: "A random image",
          text: text || "Look what I found.",
          url: currentImageUrl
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
    const message = encodeURIComponent(`Look what I found: ${currentImageUrl}`);
    window.open(`https://wa.me/?text=${message}`, "_blank", "noopener");
  }

  async function shareToInstagram() {
    const shared = await tryNativeShare("Look what I found.");
    if (shared) return;
    downloadImage();
    showToast("Image saved. Opening Instagram…");
    setTimeout(() => {
      const ua = navigator.userAgent.toLowerCase();
      const isMobile = /iphone|ipad|android/i.test(ua);
      const url = isMobile ? "instagram://library" : "https://www.instagram.com/";
      window.open(url, "_blank", "noopener");
    }, 700);
  }

  async function shareToTikTok() {
    const shared = await tryNativeShare("Look what I found.");
    if (shared) return;
    downloadImage();
    showToast("Image saved. Opening TikTok…");
    setTimeout(() => {
      const ua = navigator.userAgent.toLowerCase();
      const isMobile = /iphone|ipad|android/i.test(ua);
      const url = isMobile ? "snssdk1233://" : "https://www.tiktok.com/upload";
      window.open(url, "_blank", "noopener");
    }, 700);
  }

  regenBtn.addEventListener("click", generateRandomImage);
  downloadBtn.addEventListener("click", () => {
    if (!currentImageUrl) return;
    downloadImage();
    showToast("Saved to your device.");
  });
  whatsappBtn.addEventListener("click", shareToWhatsApp);
  instagramBtn.addEventListener("click", shareToInstagram);
  tiktokBtn.addEventListener("click", shareToTikTok);

  document.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "Enter") {
      if (document.activeElement === document.body) {
        e.preventDefault();
        generateRandomImage();
      }
    }
  });

  generateRandomImage();
})();
