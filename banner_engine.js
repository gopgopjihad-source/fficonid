window.ZX_ENGINE = (function () {
  const FLAT_BANNER_SOURCES = [
    (id) => `./banners/${id}.png`,
  ];

  const ICON_SOURCES = [
    (id) => `./icons/${id}.png`,
    (id) => `https://raw.githubusercontent.com/I-SHOW-AKIRU200/AKIRU-ICONS/main/ICONS/${id}.png`,
    (id) => `https://raw.githubusercontent.com/ShahGCreator/icon/main/PNG/${id}.png`,
    (id) => `https://raw.githubusercontent.com/jinix6/ff-resources/main/pngs/300x300/${id}.png`,
    (id) => `https://freefiremobile-a.akamaihd.net/common/Local/PK/FF_UI_Icon/${id}.png`,
  ];

  const ITEM_DB_URLS = [
    "https://raw.githubusercontent.com/I-SHOW-AKIRU200/AKIRU-ICONS/main/itemData.json",
    "https://raw.githubusercontent.com/ShahGCreator/icon/main/itemData.json",
  ];

  function isBannerId(id) {
    return /^901\d{6}$/.test(String(id));
  }

  function loadImg(url, withCors = true) {
    return new Promise((resolve) => {
      const img = new Image();
      if (withCors) img.crossOrigin = "anonymous";
      img.onload = () => resolve({ img, url, corsOk: withCors });
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function trySources(sources, id) {
    for (const fn of sources) {
      const url = fn(id);
      const res = await loadImg(url, true);
      if (res) return res;
    }
    // Fallback without CORS if host doesn't send Access-Control-Allow-Origin
    for (const fn of sources) {
      const url = fn(id);
      const res = await loadImg(url, false);
      if (res) return res;
    }
    return null;
  }

  /**
   * Straightens the ~3.35 deg clockwise tilt of Free Fire's double-card banner icon
   * and crops tightly inside the front beige frame so only the clean flat banner artwork remains.
   */
  function extractFlatBannerDataUrl(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    // If image is already wide flat banner (aspect > 1.8), return as-is
    if (w / h > 1.8) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(img, 0, 0);
      return c.toDataURL("image/png");
    }

    // Step 1: Rotate CCW by 3.35 degrees around center to level the tilted front card
    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = w;
    rotCanvas.height = h;
    const rctx = rotCanvas.getContext("2d");
    rctx.imageSmoothingEnabled = true;
    rctx.imageSmoothingQuality = "high";
    rctx.translate(w / 2, h / 2);
    rctx.rotate((-3.35 * Math.PI) / 180);
    rctx.drawImage(img, -w / 2, -h / 2, w, h);

    // Step 2: Crop tightly inside the front card artwork (zero beige border / zero duplicate card)
    const sx = Math.round(w * 0.175);
    const sy = Math.round(h * 0.244);
    const sw = Math.round(w * (0.910 - 0.175));
    const sh = Math.round(h * (0.692 - 0.244));

    // Upscale cleanly to crisp HD banner width (1024px wide)
    const outW = Math.max(sw, 960);
    const outH = Math.round((outW * sh) / sw);

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext("2d");
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

    return outCanvas.toDataURL("image/png");
  }

  async function loadAndProcess(id, cleanBannerMode = true) {
    // 1. Always check local ./banners/<id>.png first (already flat)
    if (isBannerId(id)) {
      const localFlat = await trySources(FLAT_BANNER_SOURCES, id);
      if (localFlat) {
        return {
          displayUrl: localFlat.url,
          dataUrl: null,
          sourceUrl: localFlat.url,
          label: "Original Flat Banner",
        };
      }
    }

    // 2. Load from standard icon CDNs
    const found = await trySources(ICON_SOURCES, id);
    if (!found) return null;

    // 3. If it's a Banner ID (901...) and cleanBannerMode is enabled, strip card frame & duplicate
    if (cleanBannerMode && isBannerId(id) && found.corsOk) {
      try {
        const cleanDataUrl = extractFlatBannerDataUrl(found.img);
        return {
          displayUrl: cleanDataUrl,
          dataUrl: cleanDataUrl,
          sourceUrl: found.url,
          label: "Clean Flat Banner",
        };
      } catch (_) {
        // Fallback if canvas tainted
      }
    }

    return {
      displayUrl: found.url,
      dataUrl: null,
      sourceUrl: found.url,
      label: isBannerId(id) ? "Banner Icon" : "Clean PNG Asset",
    };
  }

  return {
    ITEM_DB_URLS,
    isBannerId,
    loadAndProcess,
  };
})();
