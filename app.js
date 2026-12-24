(function () {
  const cfg = window.BIRTHDAY_CONFIG;
  if (window.TARGET_PROFILE && typeof window.TARGET_PROFILE === "object") {
    cfg.recipient = Object.assign({}, cfg.recipient, window.TARGET_PROFILE);
  }
  if (window.PIN_CONFIG && typeof window.PIN_CONFIG === "object") {
    const rawHash = typeof window.PIN_CONFIG.codeHash === "string" ? window.PIN_CONFIG.codeHash.trim().toLowerCase() : "";
    const rawCode = window.PIN_CONFIG.code != null ? String(window.PIN_CONFIG.code).trim() : "";
    if (rawHash) {
      cfg.pinHash = rawHash;
      cfg.pin = "";
    } else if (rawCode) {
      cfg.pin = rawCode;
      cfg.pinHash = "";
    }
    if (window.PIN_CONFIG.eyebrow != null) cfg.intro.pinEyebrow = window.PIN_CONFIG.eyebrow;
    if (window.PIN_CONFIG.prompt != null) cfg.intro.pinPrompt = window.PIN_CONFIG.prompt;
    if (window.PIN_CONFIG.hint != null) cfg.intro.pinHint = window.PIN_CONFIG.hint;
    if (window.PIN_CONFIG.errorMessage != null) cfg.intro.pinError = window.PIN_CONFIG.errorMessage;
  }
  if (window.SCENE2_CONFIG && typeof window.SCENE2_CONFIG === "object") {
    const s2 = window.SCENE2_CONFIG;
    if (s2.dark && typeof s2.dark === "object") {
      if (s2.dark.greeting != null) cfg.intro.darkGreeting = String(s2.dark.greeting);
      if (s2.dark.line1 != null) {
        cfg.intro.darkNote = String(s2.dark.line1);
        cfg.intro.darkAgainNote = String(s2.dark.line1);
      }
      if (s2.dark.line2 != null) {
        cfg.intro.darkSub = String(s2.dark.line2);
        cfg.intro.darkAgainSub = String(s2.dark.line2);
      }
    }
    if (s2.lit && typeof s2.lit === "object") {
      if (s2.lit.greeting != null) cfg.intro.litGreeting = String(s2.lit.greeting);
      if (s2.lit.line1 != null) cfg.intro.litHeadline = String(s2.lit.line1);
      if (s2.lit.line2 != null) cfg.intro.litSub = String(s2.lit.line2);
      if (s2.lit.buttonLabel != null) cfg.intro.litButtonLabel = String(s2.lit.buttonLabel);
    }
  }
  if (window.LETTER_CONFIG && typeof window.LETTER_CONFIG === "object") {
    const lc = window.LETTER_CONFIG;
    cfg.letter = Object.assign({}, cfg.letter, {
      eyebrow: lc.eyebrow || cfg.letter.eyebrow || "SURAT KECIL UNTUKMU",
      title: lc.title || cfg.letter.title,
      date: lc.date || cfg.letter.date,
      signature: lc.signature || "",
      cards: Array.isArray(lc.pages) ? lc.pages : cfg.letter.cards,
    });
  }

  const audio = new window.BirthdayAudio(cfg.audio);
  const $ = (id) => document.getElementById(id);

  const SCENES = ["pin", "lamp", "vinyl", "gallery", "cake", "peak", "cards", "end"];
  const stageFrame = $("stageFrame");
  const edisonBulbs = Array.from(document.querySelectorAll(".edison-bulb"));

  let currentScene = "pin";
  let wishTimeText = "";
  let wasPlayingBeforeVideo = false;
  let musicPausedForWish = false;

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const typewriterTimers = new WeakMap();

  function cancelTypewriter(el) {
    if (!el) return;
    const prev = typewriterTimers.get(el);
    if (prev) {
      clearTimeout(prev);
      typewriterTimers.delete(el);
    }
    el.classList.remove("is-typing");
  }

  function typewriterReveal(el, text, speedMs = 30, onDone) {
    if (!el) return;
    cancelTypewriter(el);
    const fullText = String(text || "");
    if (!fullText || prefersReducedMotion()) {
      el.textContent = fullText;
      if (typeof onDone === "function") onDone();
      return;
    }

    el.textContent = "";
    el.classList.add("is-typing");
    let idx = 0;

    function step() {
      idx += 1;
      el.textContent = fullText.slice(0, idx);
      if (idx < fullText.length) {
        const ch = fullText[idx - 1];
        const delay = ch === "." || ch === "," ? speedMs * 2.4 : speedMs;
        const t = setTimeout(step, delay);
        typewriterTimers.set(el, t);
      } else {
        typewriterTimers.delete(el);
        el.classList.remove("is-typing");
        if (typeof onDone === "function") onDone();
      }
    }

    const initialTimer = setTimeout(step, 120);
    typewriterTimers.set(el, initialTimer);
  }

  function triggerHaptic(pattern, pulseEl) {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
    if (pulseEl) {
      pulseEl.classList.remove("is-haptic-pulse");
      void pulseEl.offsetWidth;
      pulseEl.classList.add("is-haptic-pulse");
    }
  }

  function formatCurrentClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${hh}.${mm}`;
  }

  function formatScreenplayClock() {
    const now = new Date();
    let hours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, "0");
    const period = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${hours}:${mins} ${period}`;
  }

  function setAmbient(mode) {
    document.body.dataset.ambient = mode;
  }

  function setOverheadMode(mode) {
    stageFrame.dataset.overhead = mode;
  }

  let bulbIgnitionTimers = [];

  function clearBulbIgnitionTimers() {
    bulbIgnitionTimers.forEach((id) => clearTimeout(id));
    bulbIgnitionTimers = [];
    edisonBulbs.forEach((b) => b.classList.remove("is-bulb-flickering"));
  }

  function setAllBulbsLit(on) {
    clearBulbIgnitionTimers();
    edisonBulbs.forEach((b) => b.classList.toggle("is-bulb-on", on));
  }

  function cascadeOverheadBulbsOn() {
    clearBulbIgnitionTimers();
    edisonBulbs.forEach((b) => b.classList.remove("is-bulb-on", "is-bulb-flickering"));

    const shuffled = edisonBulbs.slice();
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    const flickerCount = Math.min(shuffled.length, 6 + Math.floor(Math.random() * 4));
    const flickerPool = new Set();
    while (flickerPool.size < flickerCount) {
      flickerPool.add(Math.floor(Math.random() * shuffled.length));
    }

    let maxSettleMs = 0;

    shuffled.forEach((bulb, orderIdx) => {
      const baseDelay = Math.round(orderIdx * 36 + Math.random() * 95);
      const willFlicker = flickerPool.has(orderIdx);

      if (!willFlicker) {
        const t = setTimeout(() => {
          bulb.classList.add("is-bulb-on");
        }, baseDelay);
        bulbIgnitionTimers.push(t);
        if (baseDelay > maxSettleMs) maxSettleMs = baseDelay;
        return;
      }

      const blinks = 2 + Math.floor(Math.random() * 2);
      let cursor = baseDelay;

      bulbIgnitionTimers.push(
        setTimeout(() => {
          bulb.classList.add("is-bulb-flickering");
        }, Math.max(0, cursor - 10))
      );

      for (let k = 0; k < blinks; k += 1) {
        const onAt = cursor;
        const onDur = 55 + Math.floor(Math.random() * 65);
        const offAt = onAt + onDur;
        const offDur = 50 + Math.floor(Math.random() * 75);

        bulbIgnitionTimers.push(
          setTimeout(() => {
            bulb.classList.add("is-bulb-on");
          }, onAt)
        );
        bulbIgnitionTimers.push(
          setTimeout(() => {
            bulb.classList.remove("is-bulb-on");
          }, offAt)
        );
        cursor = offAt + offDur;
      }

      const finalOnAt = cursor;
      bulbIgnitionTimers.push(
        setTimeout(() => {
          bulb.classList.add("is-bulb-on");
        }, finalOnAt)
      );
      bulbIgnitionTimers.push(
        setTimeout(() => {
          bulb.classList.remove("is-bulb-flickering");
        }, finalOnAt + 140)
      );

      if (finalOnAt > maxSettleMs) maxSettleMs = finalOnAt;
    });

    return maxSettleMs;
  }

  function syncAudioPill() {
    const pill = $("audioToggle");
    const label = $("audioToggleText");
    pill.classList.toggle("is-playing", audio.isPlaying);
    pill.setAttribute("aria-pressed", String(audio.isPlaying));
    label.textContent = audio.isPlaying ? "Jeda Musik" : "Putar Musik";
  }

  function showAudioPill() {
    $("soundHint").hidden = true;
    $("audioToggle").hidden = false;
    syncAudioPill();
  }

  function goToScene(name) {
    if (!SCENES.includes(name)) return;

    if (currentScene === "lamp") stopCordPhysics();
    if (currentScene === "vinyl") clearVinylTimers();
    if (currentScene === "gallery") {
      stopActiveVideo();
      cancelTypewriter(slideCaption);
    }
    if (currentScene === "end") stopEndSlideshow();
    if (currentScene === "cake") {
      stopMicBlow();
      stopHoldBlow(true);
      cancelAnimationFrame(wishRafId);
      clearCakePhaseTimers();
      clearCakeSparks();
    }

    currentScene = name;
    const idx = SCENES.indexOf(name);
    $("sceneLabel").textContent = `${String(idx + 1).padStart(2, "0")} / ${String(SCENES.length).padStart(2, "0")}`;
    $("topBar").classList.remove("is-dimmed");

    document.querySelectorAll(".scene").forEach((sec) => {
      sec.classList.toggle("is-active", sec.dataset.scene === name);
    });

    if (name === "pin") {
      setAmbient("dark");
      setOverheadMode("hidden");
      const pinSec = $("scene-pin");
      if (pinSec) {
        try {
          pinSec.focus({ preventScroll: true });
        } catch (_) {}
      }
    } else if (name === "lamp") {
      setAmbient(lampIsLit ? "warm" : "dark");
      setOverheadMode(lampIsLit ? "lit" : "off");
      syncLampCopy();
      startCordPhysics();
      audio.preloadTrack("A");
    } else if (name === "vinyl") {
      setAllBulbsLit(true);
      setAmbient("warm");
      setOverheadMode("lit");
      enterVinylScene();
    } else if (name === "gallery" || name === "cards") {
      setAllBulbsLit(true);
      setAmbient("warm");
      setOverheadMode("lit");
      if (name === "gallery") {
        renderGallerySlide(galleryIdx, false);
      }
    } else if (name === "cake") {
      setAmbient("candle");
      setOverheadMode("retracted");
      resetCakeRitual();
      audio.preloadTrack("B");
    } else if (name === "peak") {
      setAllBulbsLit(true);
      setAmbient("warm");
      setOverheadMode("lit");
      playPeakReveal();
    } else if (name === "end") {
      setAllBulbsLit(true);
      setAmbient("candle");
      setOverheadMode("ending");
      renderEndMeta();
      startEndSlideshow();
    }
  }

  function getValidatedMedia() {
    const list = Array.isArray(cfg.media) ? cfg.media : [];
    const images = [];
    let videoItem = null;

    for (const item of list) {
      if (!item || !item.src || item.enabled === false) continue;
      if (item.type === "video") {
        if (!videoItem) videoItem = item;
      } else if (images.length < 5) {
        images.push({ ...item, type: "image" });
      }
    }

    const result = [...images];
    if (videoItem) result.push(videoItem);
    return result;
  }

  const galleryItems = getValidatedMedia();

  function hydrateContent() {
    document.title = `Khusus Untukmu — ${cfg.recipient.name}`;

    $("pinEyebrow").textContent = cfg.intro.pinEyebrow;
    $("pinName").textContent = cfg.recipient.name;
    $("pinPrompt").textContent = cfg.intro.pinPrompt;
    $("pinFeedback").textContent = cfg.intro.pinHint || "";

    syncLampCopy();
    $("toVinylBtn").textContent = cfg.intro.litButtonLabel || "Klik ini ya";

    $("vinylLabelName").textContent = cfg.recipient.name;
    $("vinylSongLine").textContent = (cfg.vinyl && cfg.vinyl.songLine) || "(It's your song today, baby)";
    $("toGalleryBtn").textContent =
      (cfg.vinyl && cfg.vinyl.nextButtonLabel) || "Mau lanjut? Klik ini ya";

    const endPhotoBackdrop = $("endPhotoBackdrop");
    endPhotoBackdrop.innerHTML = "";
    galleryItems.forEach((item) => {
      if (item.type === "image") {
        const pre = new Image();
        pre.src = item.src;

        const slideImg = document.createElement("img");
        slideImg.className = "end-photo-slide";
        slideImg.src = item.src;
        slideImg.alt = "";
        endPhotoBackdrop.appendChild(slideImg);
      }
    });

    const nickname = cfg.recipient.nickname || "sayang";
    $("peakGreeting").textContent = `Happy Birthday, ${nickname}!`;

    buildCardDeck();
    hydrateLetterModal();

    const endNoteEl = $("endNote");
    endNoteEl.textContent = "";
    const noteText = String(cfg.ending.note || "");
    const newlineIdx = noteText.indexOf("\n");
    const sentenceBreakIdx = newlineIdx === -1 ? noteText.indexOf(". ") : -1;
    if (newlineIdx !== -1) {
      endNoteEl.append(
        document.createTextNode(noteText.slice(0, newlineIdx) + " "),
        Object.assign(document.createElement("br"), { className: "desktop-br" }),
        document.createTextNode(noteText.slice(newlineIdx + 1).trimStart())
      );
    } else if (sentenceBreakIdx !== -1) {
      endNoteEl.append(
        document.createTextNode(noteText.slice(0, sentenceBreakIdx + 1) + " "),
        Object.assign(document.createElement("br"), { className: "desktop-br" }),
        document.createTextNode(noteText.slice(sentenceBreakIdx + 2))
      );
    } else {
      endNoteEl.textContent = noteText;
    }

    const endTitleEl = $("endTitle");
    endTitleEl.textContent = "";
    endTitleEl.append(
      document.createTextNode("Happy Birthday, "),
      Object.assign(document.createElement("br"), { className: "desktop-br" }),
      document.createTextNode(`${cfg.recipient.name}.`)
    );
  }

  $("audioToggle").addEventListener("click", async () => {
    musicPausedForWish = false;
    await audio.toggleMusic();
    syncAudioPill();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && audio.isPlaying) {
      audio.pauseMusic();
      syncAudioPill();
    }
  });

  let pinBuffer = "";
  let pinBusy = false;

  const pinSceneEl = $("scene-pin");
  const pinDotsEl = $("pinDots");
  const pinDotNodes = Array.from(pinDotsEl.querySelectorAll(".pin-dot"));
  const pinFeedback = $("pinFeedback");
  const pinBackspaceBtn = document.querySelector(".key-btn[data-action='backspace']");

  function flashKeyVisual(btn) {
    if (!btn) return;
    btn.classList.remove("is-key-pressed");
    void btn.offsetWidth;
    btn.classList.add("is-key-pressed");
    clearTimeout(btn._pressTimer);
    btn._pressTimer = setTimeout(() => {
      btn.classList.remove("is-key-pressed");
    }, 150);
  }

  function renderPinDots() {
    pinDotNodes.forEach((dot, idx) => {
      dot.classList.toggle("is-filled", idx < pinBuffer.length);
    });
    pinDotsEl.setAttribute("aria-label", `${pinBuffer.length} dari 4 digit terisi`);
  }

  function handlePinDigit(digit, fromKeyboard = false) {
    if (currentScene !== "pin" || pinBusy || pinBuffer.length >= 4) return;
    if (fromKeyboard) {
      flashKeyVisual(document.querySelector(`.key-btn[data-key="${digit}"]`));
    }
    audio.playKeyTap();
    triggerHaptic(12);
    if (pinBuffer.length === 0) {
      pinFeedback.textContent = cfg.intro.pinHint;
      pinFeedback.classList.remove("is-error");
    }
    pinBuffer += digit;
    renderPinDots();

    if (pinBuffer.length === 4) {
      verifyPin();
    }
  }

  function handlePinBackspace(fromKeyboard = false) {
    if (currentScene !== "pin" || pinBusy || pinBuffer.length === 0) return;
    if (fromKeyboard) {
      flashKeyVisual(pinBackspaceBtn);
    }
    audio.playKeyTap();
    triggerHaptic(8);
    pinBuffer = pinBuffer.slice(0, -1);
    renderPinDots();
    pinFeedback.textContent = cfg.intro.pinHint;
    pinFeedback.classList.remove("is-error");
  }

  function clearPinBuffer() {
    if (currentScene !== "pin" || pinBusy || pinBuffer.length === 0) return;
    flashKeyVisual(pinBackspaceBtn);
    audio.playKeyTap();
    pinBuffer = "";
    renderPinDots();
    pinFeedback.textContent = cfg.intro.pinHint;
    pinFeedback.classList.remove("is-error");
  }

  function sha256Fallback(str) {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length;
    const bitLen = len * 8;
    const totalLen = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < totalLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      try {
        const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      } catch (_) {}
    }
    return sha256Fallback(str);
  }

  async function verifyPin() {
    pinBusy = true;
    const targetHash = typeof cfg.pinHash === "string" ? cfg.pinHash.trim().toLowerCase() : "";
    const isMatch = targetHash
      ? (await sha256Hex(pinBuffer)) === targetHash
      : pinBuffer === String(cfg.pin || "");

    if (isMatch) {
      pinFeedback.textContent = "Terbuka...";
      pinFeedback.classList.remove("is-error");
      triggerHaptic([16, 32, 24]);

      audio.ensureContext();
      audio.preloadTrack("A");
      audio.preloadTrack("B");

      setTimeout(() => {
        pinBuffer = "";
        renderPinDots();
        pinBusy = false;
        goToScene("lamp");
      }, 360);
      return;
    }

    audio.playError();
    triggerHaptic([35, 45, 35]);
    pinDotsEl.classList.add("is-error");
    pinFeedback.textContent = cfg.intro.pinError || "Kode belum cocok, coba lagi.";
    pinFeedback.classList.add("is-error");

    setTimeout(() => {
      pinDotsEl.classList.remove("is-error");
      pinBuffer = "";
      renderPinDots();
      pinBusy = false;
    }, 520);
  }

  document.querySelectorAll(".key-btn[data-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.blur();
      handlePinDigit(btn.dataset.key, false);
    });
  });

  pinBackspaceBtn.addEventListener("click", () => {
    pinBackspaceBtn.blur();
    handlePinBackspace(false);
  });

  function extractDigitFromKeyEvent(e) {
    if (/^[0-9]$/.test(e.key)) return e.key;
    if (e.code && /^Digit([0-9])$/.test(e.code)) return e.code.slice(5);
    if (e.code && /^Numpad([0-9])$/.test(e.code)) return e.code.slice(6);
    return null;
  }

  document.addEventListener(
    "keydown",
    (e) => {
      if (currentScene !== "pin") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const digit = extractDigitFromKeyEvent(e);
      if (digit !== null) {
        e.preventDefault();
        if (e.repeat) return;
        handlePinDigit(digit, true);
        return;
      }

      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        handlePinBackspace(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        clearPinBuffer();
      }
    },
    true
  );

  document.addEventListener("paste", (e) => {
    if (currentScene !== "pin" || pinBusy) return;
    const text = (e.clipboardData && e.clipboardData.getData("text")) || "";
    const digits = text.replace(/\D/g, "").slice(0, 4);
    if (!digits) return;
    e.preventDefault();
    pinBuffer = "";
    for (const ch of digits) {
      handlePinDigit(ch, true);
    }
  });

  if (pinSceneEl) {
    pinSceneEl.addEventListener("pointerdown", () => {
      try {
        pinSceneEl.focus({ preventScroll: true });
      } catch (_) {}
    });
  }

  let lampIsLit = false;
  let lampEverLit = false;
  const lampScene = $("scene-lamp");
  const lampSlugline = $("lampSlugline");
  const lampSlugPrefix = $("lampSlugPrefix");
  const lampClock = $("lampClock");
  const lampGreeting = $("lampGreeting");
  const pullCordPath = $("pullCordPath");
  const pullCordBobSvg = $("pullCordBobSvg");
  const lampPullBtn = $("lampPullBtn");
  const toVinylBtn = $("toVinylBtn");

  const ANCHOR_X = 80;
  const ANCHOR_Y = 34;
  const MAX_STRETCH = 112;
  const PULL_THRESHOLD = 72;

  function getCordRestLen() {
    const vh = window.innerHeight || 780;
    return Math.round(Math.max(290, Math.min(vh * 0.64 - ANCHOR_Y, 540)));
  }

  function syncLampSlugShift() {
    if (!lampSlugline || !lampSlugPrefix) return;
    const width = lampSlugPrefix.getBoundingClientRect().width;
    if (width > 0) {
      lampSlugline.style.setProperty("--slug-shift", `${-width.toFixed(2)}px`);
    }
  }

  function updateLampClockText() {
    if (lampClock) {
      lampClock.textContent = formatScreenplayClock();
    }
  }

  function syncLampCopy() {
    if (lampSlugline) {
      updateLampClockText();
      lampSlugline.hidden = false;
      syncLampSlugShift();
    }

    if (lampIsLit) {
      if (lampGreeting) {
        lampGreeting.textContent = cfg.intro.litGreeting || "Yay, thank you for turning the lights on!";
        lampGreeting.hidden = false;
      }
      $("lampHeadline").textContent = cfg.intro.litHeadline || "";
      $("lampSub").textContent = cfg.intro.litSub || "";
      return;
    }

    if (lampGreeting) {
      lampGreeting.textContent = cfg.intro.darkGreeting || "Happy birthday, sweetheart!";
      lampGreeting.hidden = false;
    }
    $("lampHeadline").textContent = lampEverLit ? cfg.intro.darkAgainNote : cfg.intro.darkNote;
    $("lampSub").textContent = lampEverLit ? cfg.intro.darkAgainSub : cfg.intro.darkSub;
  }

  let cordAngle = 0.025;
  let cordAngVel = 0.003;
  let cordStretch = 0;
  let cordStretchVel = 0;
  let isDraggingCord = false;
  let hasToggledThisPull = false;
  let cordPointerId = null;
  let cordDragStartX = 0;
  let cordDragStartY = 0;
  let cordDragTargetX = 0;
  let cordDragTargetY = 0;
  let cordRafId = null;
  let lampRevealTimer = null;
  let lampClockInterval = null;

  function renderCordGeometry() {
    const restLen = getCordRestLen();
    const len = restLen + cordStretch;
    const bobX = ANCHOR_X + Math.sin(cordAngle) * len;
    const bobY = ANCHOR_Y + Math.cos(cordAngle) * len;
    const bendOffset = -cordAngVel * 260;
    const ctrlX = ANCHOR_X + Math.sin(cordAngle) * (len * 0.5) + bendOffset;
    const ctrlY = ANCHOR_Y + Math.cos(cordAngle) * (len * 0.5);
    const deg = (-cordAngle * 180) / Math.PI;

    pullCordPath.setAttribute(
      "d",
      `M ${ANCHOR_X} ${ANCHOR_Y} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${bobX.toFixed(1)} ${bobY.toFixed(1)}`
    );
    pullCordBobSvg.setAttribute(
      "transform",
      `translate(${bobX.toFixed(1)}, ${bobY.toFixed(1)}) rotate(${deg.toFixed(1)})`
    );
    lampPullBtn.style.left = `${bobX.toFixed(1)}px`;
    lampPullBtn.style.top = `${bobY.toFixed(1)}px`;
  }

  function stepCordPhysics(now) {
    if (currentScene !== "lamp") {
      cordRafId = null;
      return;
    }

    const restLen = getCordRestLen();
    if (isDraggingCord) {
      const desiredAngle = Math.max(-0.26, Math.min(0.26, Math.atan2(cordDragTargetX, restLen + cordDragTargetY)));
      const desiredStretch = Math.max(-8, Math.min(MAX_STRETCH, cordDragTargetY));
      cordAngVel = (desiredAngle - cordAngle) * 0.32;
      cordAngle += cordAngVel;
      cordStretchVel = (desiredStretch - cordStretch) * 0.38;
      cordStretch += cordStretchVel;
    } else {
      const ambientBreeze = Math.sin(now * 0.00145) * 0.00032 + Math.sin(now * 0.00068) * 0.00018;
      const gravityRestore = -0.018 * cordAngle;
      cordAngVel = (cordAngVel + gravityRestore + ambientBreeze) * 0.968;
      cordAngle += cordAngVel;

      const springForce = -0.15 * cordStretch;
      cordStretchVel = (cordStretchVel + springForce) * 0.78;
      cordStretch += cordStretchVel;
    }

    renderCordGeometry();
    cordRafId = requestAnimationFrame(stepCordPhysics);
  }

  function startCordPhysics() {
    updateLampClockText();
    syncLampSlugShift();
    if (!lampClockInterval) {
      lampClockInterval = setInterval(() => {
        if (currentScene === "lamp") {
          updateLampClockText();
        }
      }, 15000);
    }
    if (!cordRafId) {
      cordRafId = requestAnimationFrame(stepCordPhysics);
    }
  }

  function stopCordPhysics() {
    if (cordRafId) {
      cancelAnimationFrame(cordRafId);
      cordRafId = null;
    }
    if (lampClockInterval) {
      clearInterval(lampClockInterval);
      lampClockInterval = null;
    }
  }

  window.addEventListener("resize", () => {
    if (currentScene === "lamp") {
      renderCordGeometry();
      syncLampSlugShift();
    }
  });

  function setLampNextButtonVisible(visible) {
    toVinylBtn.classList.toggle("is-revealed", visible);
    toVinylBtn.setAttribute("aria-hidden", String(!visible));
    toVinylBtn.tabIndex = visible ? 0 : -1;
  }

  function triggerLampCopyFade() {
    const copyBlock = lampScene.querySelector(".scene-copy-block--lamp");
    if (!copyBlock) return;
    copyBlock.classList.remove("is-copy-fade");
    void copyBlock.offsetWidth;
    copyBlock.classList.add("is-copy-fade");
  }

  function toggleLamp(swingDir = 1) {
    if (lampRevealTimer) {
      clearTimeout(lampRevealTimer);
      lampRevealTimer = null;
    }

    lampIsLit = !lampIsLit;
    if (lampIsLit) lampEverLit = true;

    audio.playLampClick(lampIsLit);
    triggerHaptic(lampIsLit ? 30 : 22);
    cordAngVel += 0.072 * (swingDir >= 0 ? 1 : -1);

    if (lampIsLit) {
      lampScene.classList.add("is-lit");
      setAmbient("warm");
      setOverheadMode("lit");
      const settleMs = cascadeOverheadBulbsOn();
      syncLampCopy();
      triggerLampCopyFade();
      setLampNextButtonVisible(false);

      const revealDelay = Math.max(920, Math.min(1380, settleMs + 140));
      lampRevealTimer = setTimeout(() => {
        if (lampIsLit && currentScene === "lamp") {
          setLampNextButtonVisible(true);
        }
      }, revealDelay);
    } else {
      lampScene.classList.remove("is-lit");
      setAmbient("dark");
      setOverheadMode("off");
      setAllBulbsLit(false);

      setLampNextButtonVisible(false);
      syncLampCopy();
      triggerLampCopyFade();
    }
  }

  lampPullBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.ensureContext();
    isDraggingCord = true;
    hasToggledThisPull = false;
    cordPointerId = e.pointerId;
    cordDragStartX = e.clientX;
    cordDragStartY = e.clientY;
    cordDragTargetX = 0;
    cordDragTargetY = 0;
    lampPullBtn.setPointerCapture(e.pointerId);
    lampPullBtn.classList.add("is-pulling");
  });

  lampPullBtn.addEventListener("pointermove", (e) => {
    if (!isDraggingCord || e.pointerId !== cordPointerId) return;
    cordDragTargetX = Math.max(-68, Math.min(68, e.clientX - cordDragStartX));
    cordDragTargetY = Math.max(-10, Math.min(MAX_STRETCH, e.clientY - cordDragStartY));

    if (!hasToggledThisPull && cordDragTargetY >= PULL_THRESHOLD) {
      hasToggledThisPull = true;
      toggleLamp(cordDragTargetX || 1);
    }
  });

  function releaseCord(e) {
    if (!isDraggingCord || (e && e.pointerId !== cordPointerId)) return;
    const dx = cordDragTargetX;
    const didToggle = hasToggledThisPull;
    isDraggingCord = false;
    hasToggledThisPull = false;
    cordPointerId = null;
    lampPullBtn.classList.remove("is-pulling");

    if (didToggle) {
      cordStretchVel = -16;
    } else {
      cordStretchVel = -8;
      cordAngVel += (dx >= 0 ? 1 : -1) * 0.042;
    }
  }

  lampPullBtn.addEventListener("pointerup", releaseCord);
  lampPullBtn.addEventListener("pointercancel", () => {
    isDraggingCord = false;
    hasToggledThisPull = false;
    cordPointerId = null;
    lampPullBtn.classList.remove("is-pulling");
  });

  lampPullBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cordStretch = PULL_THRESHOLD;
      toggleLamp(1);
      cordStretchVel = -14;
    }
  });

  toVinylBtn.addEventListener("click", () => {
    if (!lampIsLit) return;
    audio.ensureContext();
    goToScene("vinyl");
  });

  let vinylStarted = false;
  let vinylRevealTimers = [];
  const turntableStage = $("turntableStage");
  const vinylSongLine = $("vinylSongLine");
  const playVinylBtn = $("playVinylBtn");
  const toGalleryBtn = $("toGalleryBtn");

  function clearVinylTimers() {
    vinylRevealTimers.forEach((id) => clearTimeout(id));
    vinylRevealTimers = [];
  }

  function scheduleVinylReveal() {
    clearVinylTimers();
    vinylSongLine.classList.remove("is-visible");
    toGalleryBtn.hidden = false;
    toGalleryBtn.classList.remove("is-visible");

    vinylRevealTimers.push(
      setTimeout(() => {
        if (currentScene === "vinyl") {
          vinylSongLine.classList.add("is-visible");
        }
      }, 520)
    );

    vinylRevealTimers.push(
      setTimeout(() => {
        if (currentScene === "vinyl") {
          toGalleryBtn.classList.add("is-visible");
        }
      }, 1380)
    );
  }

  async function startVinylPlayer(fromAuto = false) {
    if (vinylStarted && audio.isPlaying) {
      turntableStage.classList.add("is-arm-moving", "is-spinning");
      scheduleVinylReveal();
      return;
    }

    vinylStarted = true;
    playVinylBtn.hidden = true;
    clearVinylTimers();
    vinylSongLine.classList.remove("is-visible");
    toGalleryBtn.hidden = false;
    toGalleryBtn.classList.remove("is-visible");

    turntableStage.classList.remove("is-arm-moving", "is-spinning");
    void turntableStage.offsetWidth;
    requestAnimationFrame(() => {
      if (currentScene === "vinyl") {
        turntableStage.classList.add("is-arm-moving");
      }
    });

    if (!fromAuto) triggerHaptic(16);

    vinylRevealTimers.push(
      setTimeout(() => {
        if (currentScene !== "vinyl") return;
        turntableStage.classList.add("is-spinning");
        audio.playNeedleDrop();
      }, 920)
    );

    vinylRevealTimers.push(
      setTimeout(async () => {
        if (currentScene !== "vinyl") return;
        try {
          await audio.startMusic(1150, "A");
        } catch (_) {}

        if (audio.isPlaying) {
          showAudioPill();
          playVinylBtn.hidden = true;
        } else {
          // Fallback if autoplay is blocked on direct ?scene=vinyl
          playVinylBtn.hidden = false;
        }
      }, 1000)
    );

    vinylRevealTimers.push(
      setTimeout(() => {
        if (currentScene === "vinyl") {
          vinylSongLine.classList.add("is-visible");
        }
      }, 1450)
    );

    vinylRevealTimers.push(
      setTimeout(() => {
        if (currentScene === "vinyl") {
          toGalleryBtn.classList.add("is-visible");
        }
      }, 2250)
    );
  }

  function enterVinylScene() {
    startVinylPlayer(true);
  }

  playVinylBtn.addEventListener("click", () => {
    audio.ensureContext();
    startVinylPlayer(false);
  });

  turntableStage.addEventListener("click", () => {
    audio.ensureContext();
    if (!audio.isPlaying) {
      startVinylPlayer(false);
    }
  });

  turntableStage.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      audio.ensureContext();
      if (!audio.isPlaying) startVinylPlayer(false);
    }
  });

  toGalleryBtn.addEventListener("click", () => {
    clearVinylTimers();
    galleryIdx = 0;
    goToScene("gallery");
  });

  let galleryIdx = 0;
  let glitchPulseTimer = null;
  const starringTitle = $("starringTitle");
  const slideMount = $("slideMount");
  const slideMediaBox = $("slideMediaBox");
  const slideMediaStage = $("slideMediaStage");
  const slideCaption = $("slideCaption");
  const galleryPrevBtn = $("galleryPrevBtn");
  const galleryNextBtn = $("galleryNextBtn");

  function triggerAnalogGlitch() {
    if (prefersReducedMotion()) return;
    if (glitchPulseTimer) clearTimeout(glitchPulseTimer);
    slideMediaBox.classList.remove("is-glitching");
    void slideMediaBox.offsetWidth;
    slideMediaBox.classList.add("is-glitching");
    glitchPulseTimer = setTimeout(() => {
      slideMediaBox.classList.remove("is-glitching");
      glitchPulseTimer = null;
    }, 340);
  }

  function stopActiveVideo() {
    const vid = slideMediaStage.querySelector("video");
    if (vid && !vid.paused) {
      vid.pause();
    }
    if (wasPlayingBeforeVideo) {
      wasPlayingBeforeVideo = false;
      audio.setDuck(1, 650);
    }
  }

  function renderGallerySlide(index, animate = true) {
    if (!galleryItems.length) {
      goToScene("cake");
      return;
    }

    stopActiveVideo();
    galleryIdx = Math.max(0, Math.min(index, galleryItems.length - 1));
    const item = galleryItems[galleryIdx];

    const applySlide = () => {
      slideMediaStage.innerHTML = "";
      const isVideo = item.type === "video";
      slideMediaBox.classList.toggle("is-video-active", isVideo);

      if (isVideo) {
        const formatSec = (sec) => {
          if (!Number.isFinite(sec) || sec < 0) return "0:00";
          const m = Math.floor(sec / 60);
          const s = Math.floor(sec % 60);
          return `${m}:${String(s).padStart(2, "0")}`;
        };

        const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
        const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z"/></svg>';
        const volOnIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a3.5 3.5 0 0 0-2-3.16v6.32a3.5 3.5 0 0 0 2-3.16zm-2-7.45v2.06a6 6 0 0 1 0 10.78v2.06a8 8 0 0 0 0-14.9z"/></svg>';
        const volOffIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.59 3 2.7 2.7-1.41 1.41L15.17 13.4l-2.7 2.7-1.42-1.41 2.71-2.7-2.71-2.7 1.42-1.42 2.7 2.71 2.71-2.71 1.41 1.42z"/></svg>';

        const shell = document.createElement("div");
        shell.className = "custom-video-shell";
        shell.addEventListener("contextmenu", (e) => e.preventDefault());
        shell.addEventListener("dragstart", (e) => e.preventDefault());

        const video = document.createElement("video");
        video.src = item.src;
        if (item.poster) video.poster = item.poster;
        video.controls = false;
        video.setAttribute("controlsList", "nodownload noplaybackrate");
        video.disablePictureInPicture = true;
        video.playsInline = true;
        video.setAttribute("webkit-playsinline", "");
        video.preload = "metadata";
        video.volume = 0.75;

        const tapShield = document.createElement("div");
        tapShield.className = "custom-video-tap-shield";
        tapShield.addEventListener("contextmenu", (e) => e.preventDefault());

        const centerPlay = document.createElement("button");
        centerPlay.type = "button";
        centerPlay.className = "custom-video-center-play";
        centerPlay.setAttribute("aria-label", "Putar video");
        centerPlay.innerHTML = playIcon;

        const bar = document.createElement("div");
        bar.className = "custom-video-bar";
        bar.addEventListener("click", (e) => e.stopPropagation());

        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "cv-btn";
        playBtn.setAttribute("aria-label", "Putar video");
        playBtn.innerHTML = playIcon;

        const timeLabel = document.createElement("span");
        timeLabel.className = "cv-time";
        timeLabel.textContent = "0:00 / 0:00";

        const seek = document.createElement("input");
        seek.type = "range";
        seek.className = "cv-seek";
        seek.min = "0";
        seek.max = "100";
        seek.step = "0.1";
        seek.value = "0";
        seek.setAttribute("aria-label", "Progres video");

        const muteBtn = document.createElement("button");
        muteBtn.type = "button";
        muteBtn.className = "cv-btn";
        muteBtn.setAttribute("aria-label", "Matikan suara video");
        muteBtn.innerHTML = volOnIcon;

        bar.append(playBtn, timeLabel, seek, muteBtn);
        shell.append(video, tapShield, centerPlay, bar);

        const syncVideoDuck = () => {
          if (!video.paused && !video.ended && !video.muted && video.volume > 0) {
            if (audio.isPlaying) {
              wasPlayingBeforeVideo = true;
              audio.setDuck(0.35, 450);
            }
          } else if (wasPlayingBeforeVideo) {
            wasPlayingBeforeVideo = false;
            audio.setDuck(1, 650);
          }
        };

        const syncControlsUI = () => {
          const playing = !video.paused && !video.ended;
          shell.classList.toggle("is-playing", playing);
          playBtn.innerHTML = playing ? pauseIcon : playIcon;
          playBtn.setAttribute("aria-label", playing ? "Jeda video" : "Putar video");
          muteBtn.innerHTML = video.muted || video.volume === 0 ? volOffIcon : volOnIcon;
          muteBtn.setAttribute("aria-label", video.muted ? "Nyalakan suara video" : "Matikan suara video");
        };

        const togglePlay = () => {
          if (video.paused || video.ended) {
            video.volume = 0.75;
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        };

        tapShield.addEventListener("click", togglePlay);
        centerPlay.addEventListener("click", (e) => {
          e.stopPropagation();
          togglePlay();
        });
        playBtn.addEventListener("click", togglePlay);

        muteBtn.addEventListener("click", () => {
          video.muted = !video.muted;
          if (!video.muted && video.volume === 0) video.volume = 0.75;
          syncControlsUI();
          syncVideoDuck();
        });

        let isSeeking = false;
        seek.addEventListener("input", () => {
          isSeeking = true;
          if (Number.isFinite(video.duration) && video.duration > 0) {
            const targetTime = (Number(seek.value) / 100) * video.duration;
            video.currentTime = targetTime;
            timeLabel.textContent = `${formatSec(targetTime)} / ${formatSec(video.duration)}`;
          }
        });
        seek.addEventListener("change", () => {
          isSeeking = false;
        });

        const updateTime = () => {
          const dur = Number.isFinite(video.duration) ? video.duration : 0;
          const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
          timeLabel.textContent = `${formatSec(cur)} / ${formatSec(dur)}`;
          if (!isSeeking && dur > 0) {
            seek.value = String((cur / dur) * 100);
          }
        };

        video.addEventListener("loadedmetadata", updateTime);
        video.addEventListener("timeupdate", updateTime);

        video.addEventListener("play", () => {
          triggerAnalogGlitch();
          syncControlsUI();
          syncVideoDuck();
        });
        video.addEventListener("volumechange", () => {
          syncControlsUI();
          syncVideoDuck();
        });

        const restoreMusic = () => {
          syncControlsUI();
          if (wasPlayingBeforeVideo) {
            wasPlayingBeforeVideo = false;
            audio.setDuck(1, 650);
          }
        };
        video.addEventListener("pause", restoreMusic);
        video.addEventListener("ended", restoreMusic);

        video.addEventListener("error", () => {
          slideMediaStage.innerHTML = `<div class="slide-media-fallback"><span>Video belum tersedia (${item.src})</span></div>`;
        });

        slideMediaStage.appendChild(shell);
      } else {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.alt || `Kenangan ${galleryIdx + 1}`;
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", () => {
          slideMediaStage.innerHTML = `<div class="slide-media-fallback"><span>Foto belum tersedia (${item.src})</span></div>`;
        });
        slideMediaStage.appendChild(img);
      }

      if (starringTitle) {
        starringTitle.hidden = galleryIdx !== 0;
      }

      cancelTypewriter(slideCaption);
      typewriterReveal(slideCaption, item.caption || "", 32);
      galleryPrevBtn.hidden = galleryIdx === 0;
      galleryNextBtn.textContent =
        galleryIdx === galleryItems.length - 1 ? "Keluarkan Kue" : "Berikutnya";

      triggerAnalogGlitch();
    };

    if (!animate) {
      applySlide();
      return;
    }

    audio.playSlideClick();
    slideMount.classList.add("is-switching");
    setTimeout(() => {
      applySlide();
      slideMount.classList.remove("is-switching");
    }, 200);
  }

  galleryNextBtn.addEventListener("click", () => {
    if (galleryIdx < galleryItems.length - 1) {
      renderGallerySlide(galleryIdx + 1, true);
    } else {
      stopActiveVideo();
      goToScene("cake");
    }
  });

  galleryPrevBtn.addEventListener("click", () => {
    if (galleryIdx > 0) {
      renderGallerySlide(galleryIdx - 1, true);
    }
  });

  slideMediaBox.addEventListener("click", () => {
    const item = galleryItems[galleryIdx];
    if (item && item.type === "video") return;
    if (galleryIdx < galleryItems.length - 1) {
      renderGallerySlide(galleryIdx + 1, true);
    }
  });

  const TOTAL_CANDLES = 5;
  const cakeScene = $("scene-cake");
  const cakeStage = $("cakeStage");
  const cakeSparksCanvas = $("cakeSparksCanvas");
  const candleGroups = Array.from(document.querySelectorAll(".candle-group"));
  const candleCounter = $("candleCounter");
  const matchbox = $("matchbox");
  const matchstick = $("matchstick");
  const matchFlameTip = $("matchFlameTip");
  const matchCaption = $("matchCaption");
  const ritualTitle = $("ritualTitle");
  const ritualSub = $("ritualSub");
  const strikeAction = $("strikeAction");
  const strikeMatchBtn = $("strikeMatchBtn");
  const wishTimerBox = $("wishTimerBox");
  const wishBar = $("wishBar");
  const wishSeconds = $("wishSeconds");
  const skipWishBtn = $("skipWishBtn");
  const blowControls = $("blowControls");
  const blowHoldBtn = $("blowHoldBtn");
  const blowHoldFill = $("blowHoldFill");
  const micToggleBtn = $("micToggleBtn");
  const micMeter = $("micMeter");
  const micMeterFill = $("micMeterFill");
  const micPrivacyNote = $("micPrivacyNote");

  let cakePhase = "strike";
  let isStrikingMatch = false;
  let strikeTimers = [];
  let extinguishTimers = [];
  let litState = Array(TOTAL_CANDLES).fill(false);
  let wishRafId = null;
  let blowHoldRaf = null;
  let blowHoldStart = 0;

  let micStream = null;
  let micSource = null;
  let micAnalyser = null;
  let micRafId = null;
  let micActive = false;
  let micSustainedMs = 0;
  let micLastFrame = 0;

  let sparkParticles = [];
  let sparkRafId = null;

  function resizeSparksCanvas() {
    if (!cakeSparksCanvas) return null;
    const rect = cakeSparksCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cakeSparksCanvas.width !== Math.round(w * dpr) || cakeSparksCanvas.height !== Math.round(h * dpr)) {
      cakeSparksCanvas.width = Math.round(w * dpr);
      cakeSparksCanvas.height = Math.round(h * dpr);
    }
    const ctx = cakeSparksCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function clearCakeSparks() {
    sparkParticles = [];
    if (sparkRafId) {
      cancelAnimationFrame(sparkRafId);
      sparkRafId = null;
    }
    if (cakeSparksCanvas) {
      const ctx = cakeSparksCanvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, cakeSparksCanvas.width, cakeSparksCanvas.height);
    }
  }

  function spawnCakeSparks(stageX, stageY, count, mode) {
    if (prefersReducedMotion() || !cakeSparksCanvas) return;
    // Canvas has inset: -30px around cakeStage
    const cx = stageX + 30;
    const cy = stageY + 30;

    for (let i = 0; i < count; i++) {
      if (mode === "strike") {
        const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 1.1;
        const speed = 1.4 + Math.random() * 3.4;
        sparkParticles.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 4,
          vx: Math.cos(angle) * speed - 0.8,
          vy: Math.sin(angle) * speed - 0.6,
          gravity: 0.14,
          drag: 0.96,
          life: 1,
          decay: 0.028 + Math.random() * 0.025,
          size: 1.4 + Math.random() * 2.1,
          color: Math.random() > 0.35 ? "#fff1be" : "#ff9b42",
          tail: true,
        });
      } else {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const speed = 0.55 + Math.random() * 1.65;
        sparkParticles.push({
          x: cx + (Math.random() - 0.5) * 5,
          y: cy,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.45,
          vy: Math.sin(angle) * speed - 0.35,
          gravity: 0.018,
          drag: 0.985,
          life: 1,
          decay: 0.014 + Math.random() * 0.016,
          size: 1.1 + Math.random() * 1.7,
          color: Math.random() > 0.4 ? "#ff8c38" : "#ffd68a",
          tail: false,
        });
      }
    }

    if (!sparkRafId) {
      sparkRafId = requestAnimationFrame(stepCakeSparks);
    }
  }

  function stepCakeSparks() {
    const info = resizeSparksCanvas();
    if (!info) {
      sparkRafId = null;
      return;
    }
    const { ctx, w, h } = info;
    ctx.clearRect(0, 0, w, h);

    for (let i = sparkParticles.length - 1; i >= 0; i--) {
      const p = sparkParticles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;

      if (p.life <= 0) {
        sparkParticles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.tail) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (sparkParticles.length > 0) {
      sparkRafId = requestAnimationFrame(stepCakeSparks);
    } else {
      ctx.clearRect(0, 0, w, h);
      sparkRafId = null;
    }
  }

  function clearCakePhaseTimers() {
    strikeTimers.forEach((id) => clearTimeout(id));
    strikeTimers = [];
    extinguishTimers.forEach((id) => clearTimeout(id));
    extinguishTimers = [];
  }

  function litCount() {
    return litState.filter(Boolean).length;
  }

  function resetCakeRitual() {
    clearCakePhaseTimers();
    stopMicBlow();
    stopHoldBlow(true);
    cancelAnimationFrame(wishRafId);
    clearCakeSparks();
    cancelTypewriter(ritualSub);
    musicPausedForWish = false;
    isStrikingMatch = false;

    cakePhase = "strike";
    litState = Array(TOTAL_CANDLES).fill(false);
    cakeScene.classList.remove("is-extinguished-dark");
    cakeStage.classList.remove("is-cake-zoomed", "is-blowing");
    candleGroups.forEach((g) => g.classList.remove("is-lit", "is-smoking", "is-ember"));

    cakeScene.dataset.lit = "0";
    candleCounter.textContent = `0 / ${TOTAL_CANDLES}`;

    matchbox.classList.remove("is-striking", "is-box-done");
    matchstick.classList.remove("is-hidden", "is-match-lit", "is-dragging", "is-striking");
    resetMatchPosition();
    matchCaption.classList.remove("is-visible");

    ritualTitle.hidden = true;
    ritualTitle.textContent = "";
    ritualTitle.classList.remove("ritual-serif-script");
    ritualSub.classList.remove("ritual-serif-script");
    ritualSub.classList.add("typewriter-text");
    typewriterReveal(ritualSub, cfg.cake.idlePrompt, 26);

    strikeAction.hidden = false;
    wishTimerBox.hidden = true;
    blowControls.hidden = true;
  }

  function strikeMatch(onLitCallback) {
    if (cakePhase !== "strike" || isStrikingMatch) return;
    isStrikingMatch = true;
    strikeAction.hidden = true;
    audio.ensureContext();

    matchstick.classList.remove("is-returning");
    matchstick.style.transform = "";
    matchstick.classList.add("is-striking");
    matchbox.classList.add("is-striking");

    strikeTimers.push(
      setTimeout(() => {
        audio.playMatchStrike();
        triggerHaptic([18, 22]);
        spawnCakeSparks(74, 266, 18, "strike");
      }, 170)
    );

    strikeTimers.push(
      setTimeout(() => {
        spawnCakeSparks(58, 264, 10, "strike");
      }, 270)
    );

    strikeTimers.push(
      setTimeout(() => {
        matchstick.classList.remove("is-striking");
        matchbox.classList.remove("is-striking");
        matchstick.classList.add("is-match-lit");
        matchbox.classList.add("is-box-done");
        resetMatchPosition();

        cakePhase = "lighting";
        isStrikingMatch = false;
        matchCaption.classList.add("is-visible");
        updateLightingCopy();

        if (typeof onLitCallback === "function") {
          onLitCallback();
        }
      }, 540)
    );
  }

  strikeMatchBtn.addEventListener("click", () => strikeMatch());

  function updateLightingCopy() {
    const count = litCount();
    cakeScene.dataset.lit = String(count);
    candleCounter.textContent = `${count} / ${TOTAL_CANDLES}`;
  }

  function lightCandle(index) {
    if (cakePhase !== "lighting" || litState[index]) return;
    litState[index] = true;

    const group = candleGroups[index];
    group.classList.remove("is-smoking", "is-ember");
    group.classList.add("is-lit");

    const count = litCount();
    audio.playIgnite(count);
    triggerHaptic(40, cakeScene);
    updateLightingCopy();

    if (count === TOTAL_CANDLES) {
      cakePhase = "preparing-wish";
      isDraggingMatch = false;
      matchstick.classList.add("is-hidden");
      matchbox.classList.add("is-box-done");
      matchCaption.classList.remove("is-visible");
      cakeStage.classList.add("is-cake-zoomed");

      strikeTimers.push(
        setTimeout(() => {
          if (currentScene === "cake" && cakePhase === "preparing-wish") {
            enterWishPhase();
          }
        }, 800)
      );
    }
  }

  let isDraggingMatch = false;
  let dragPointerId = null;

  function resetMatchPosition() {
    matchstick.classList.add("is-returning");
    matchstick.style.transform = "translate3d(0px, 0px, 0)";
  }

  function checkMatchHitsCandles() {
    if (cakePhase !== "lighting") return;
    const tipRect = matchFlameTip.getBoundingClientRect();
    const tipX = tipRect.left + tipRect.width / 2;
    const tipY = tipRect.top + tipRect.height / 2;

    candleGroups.forEach((group, idx) => {
      if (litState[idx]) return;
      const wickRect = group.querySelector(".candle-wick").getBoundingClientRect();
      const wickX = wickRect.left + wickRect.width / 2;
      const wickY = wickRect.top + wickRect.height / 2;
      if (Math.hypot(tipX - wickX, tipY - wickY) < 34) {
        lightCandle(idx);
      }
    });
  }

  function moveMatchToPointer(e) {
    const stageRect = cakeStage.getBoundingClientRect();
    const baseLeft = stageRect.left + stageRect.width / 2 + 22;
    const baseTop = stageRect.top + 232 + 23;
    const touchLift = e.pointerType === "touch" ? 42 : 8;
    const dx = e.clientX - baseLeft + 26;
    const dy = e.clientY - baseTop - touchLift;
    matchstick.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    checkMatchHitsCandles();
  }

  matchstick.addEventListener("pointerdown", (e) => {
    if (isStrikingMatch) return;
    if (cakePhase === "strike") {
      e.preventDefault();
      strikeMatch();
      return;
    }
    if (cakePhase !== "lighting") return;
    e.preventDefault();

    isDraggingMatch = true;
    dragPointerId = e.pointerId;
    matchstick.setPointerCapture(e.pointerId);
    matchstick.classList.remove("is-returning");
    matchstick.classList.add("is-dragging");
    moveMatchToPointer(e);
  });

  matchstick.addEventListener("pointermove", (e) => {
    if (!isDraggingMatch || e.pointerId !== dragPointerId) return;
    e.preventDefault();
    moveMatchToPointer(e);
  });

  function endMatchDrag(e) {
    if (!isDraggingMatch || (e && e.pointerId !== dragPointerId)) return;
    isDraggingMatch = false;
    dragPointerId = null;
    matchstick.classList.remove("is-dragging");
    resetMatchPosition();
  }

  matchstick.addEventListener("pointerup", endMatchDrag);
  matchstick.addEventListener("pointercancel", endMatchDrag);

  candleGroups.forEach((group, idx) => {
    const moveAndLight = () => {
      if (cakePhase !== "lighting" || litState[idx]) return;
      const wickRect = group.querySelector(".candle-wick").getBoundingClientRect();
      const stageRect = cakeStage.getBoundingClientRect();
      const baseLeft = stageRect.left + stageRect.width / 2 + 22;
      const baseTop = stageRect.top + 232 + 23;
      const dx = wickRect.left - baseLeft + 44;
      const dy = wickRect.top - baseTop + 4;

      matchstick.classList.add("is-returning");
      matchstick.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      setTimeout(() => {
        lightCandle(idx);
        if (cakePhase === "lighting") {
          setTimeout(resetMatchPosition, 220);
        }
      }, 170);
    };

    const activateCandle = () => {
      if (isStrikingMatch || litState[idx]) return;
      if (cakePhase === "strike") {
        strikeMatch(moveAndLight);
        return;
      }
      if (cakePhase === "lighting") {
        moveAndLight();
      }
    };

    group.addEventListener("click", activateCandle);
    group.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activateCandle();
      }
    });
  });

  function setSkipWishVisible(visible) {
    skipWishBtn.classList.toggle("is-visible", visible);
    skipWishBtn.setAttribute("aria-hidden", String(!visible));
    skipWishBtn.tabIndex = visible ? 0 : -1;
  }

  function enterWishPhase() {
    cakePhase = "wish";
    isDraggingMatch = false;
    matchstick.classList.add("is-hidden");
    matchbox.classList.add("is-box-done");
    matchCaption.classList.remove("is-visible");

    setOverheadMode("retracted");
    setAllBulbsLit(false);
    cakeStage.classList.add("is-cake-zoomed");

    if (audio.isPlaying) {
      musicPausedForWish = true;
      audio.fadeOutMusic(1500, syncAudioPill);
    }

    cancelTypewriter(ritualSub);
    ritualTitle.hidden = false;
    ritualTitle.classList.add("ritual-serif-script");
    ritualTitle.textContent = cfg.cake.wishHeadline;
    ritualSub.classList.remove("typewriter-text");
    ritualSub.classList.add("ritual-serif-script");
    ritualSub.textContent = cfg.cake.wishSub;
    wishTimerBox.hidden = false;
    setSkipWishVisible(false);
    wishBar.style.width = "0%";

    const durationMs = (cfg.cake.wishDurationSeconds || 10) * 1000;
    const start = performance.now();
    let skipShown = false;

    function tickWish(now) {
      if (cakePhase !== "wish") return;
      const elapsed = now - start;
      const ratio = Math.min(elapsed / durationMs, 1);
      wishBar.style.width = `${(ratio * 100).toFixed(1)}%`;
      const remaining = Math.max(1, Math.ceil((durationMs - elapsed) / 1000));
      wishSeconds.textContent = `${remaining} DETIK`;

      if (elapsed >= 3500 && !skipShown) {
        skipShown = true;
        setSkipWishVisible(true);
      }

      if (ratio >= 1) {
        enterBlowPhase();
        return;
      }
      wishRafId = requestAnimationFrame(tickWish);
    }

    wishRafId = requestAnimationFrame(tickWish);
  }

  skipWishBtn.addEventListener("click", () => {
    if (cakePhase === "wish") {
      cancelAnimationFrame(wishRafId);
      enterBlowPhase();
    }
  });

  function enterBlowPhase() {
    cakePhase = "blow";
    wishTimerBox.hidden = true;
    blowControls.hidden = false;
    blowHoldFill.style.width = "0%";
    ritualTitle.hidden = false;
    ritualTitle.classList.add("ritual-serif-script");
    ritualTitle.textContent = cfg.cake.blowHeadline;
    ritualSub.classList.remove("typewriter-text");
    ritualSub.classList.add("ritual-serif-script");
    ritualSub.textContent = cfg.cake.blowSub;
  }

  const HOLD_BLOW_MS = 850;

  function startHoldBlow(e) {
    if (cakePhase !== "blow") return;
    e.preventDefault();
    audio.ensureContext();
    blowHoldStart = performance.now();
    cakeStage.classList.add("is-blowing");

    function stepHold(now) {
      if (cakePhase !== "blow" || !blowHoldStart) return;
      const progress = Math.min((now - blowHoldStart) / HOLD_BLOW_MS, 1);
      blowHoldFill.style.width = `${(progress * 100).toFixed(1)}%`;
      cakeStage.style.setProperty("--blow-force", (0.25 + progress * 0.75).toFixed(2));

      if (progress >= 1) {
        stopHoldBlow(false);
        extinguishCandles();
        return;
      }
      blowHoldRaf = requestAnimationFrame(stepHold);
    }

    blowHoldRaf = requestAnimationFrame(stepHold);
  }

  function stopHoldBlow(resetVisual = true) {
    blowHoldStart = 0;
    if (blowHoldRaf) {
      cancelAnimationFrame(blowHoldRaf);
      blowHoldRaf = null;
    }
    if (resetVisual && cakePhase === "blow") {
      blowHoldFill.style.width = "0%";
      cakeStage.classList.remove("is-blowing");
      cakeStage.style.removeProperty("--blow-force");
    }
  }

  blowHoldBtn.addEventListener("pointerdown", startHoldBlow);
  blowHoldBtn.addEventListener("pointerup", () => stopHoldBlow(true));
  blowHoldBtn.addEventListener("pointerleave", () => stopHoldBlow(true));
  blowHoldBtn.addEventListener("pointercancel", () => stopHoldBlow(true));

  async function enableMicBlow() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micToggleBtn.textContent = "Mikrofon tidak tersedia di browser ini";
      return;
    }
    try {
      const ctx = audio.ensureContext();
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micSource = ctx.createMediaStreamSource(micStream);
      micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 512;
      micAnalyser.smoothingTimeConstant = 0.7;
      micSource.connect(micAnalyser);

      micActive = true;
      micSustainedMs = 0;
      micLastFrame = performance.now();
      micToggleBtn.classList.add("is-active");
      micToggleBtn.textContent = "Mikrofon aktif — tiup ke layar";
      micMeter.hidden = false;
      micPrivacyNote.hidden = false;

      const data = new Uint8Array(micAnalyser.frequencyBinCount);
      function monitorMic(now) {
        if (!micActive || cakePhase !== "blow") return;
        const dt = now - micLastFrame;
        micLastFrame = now;

        micAnalyser.getByteFrequencyData(data);
        let sum = 0;
        const bins = 42;
        for (let i = 1; i <= bins; i++) sum += data[i];
        const avg = sum / bins;
        const norm = Math.min(avg / 95, 1);
        micMeterFill.style.width = `${Math.round(norm * 100)}%`;

        if (avg > 44) {
          cakeStage.classList.add("is-blowing");
          cakeStage.style.setProperty("--blow-force", Math.min(0.35 + norm * 0.65, 1).toFixed(2));
          micSustainedMs += dt;
          if (micSustainedMs >= 460) {
            stopMicBlow();
            extinguishCandles();
            return;
          }
        } else {
          micSustainedMs = Math.max(0, micSustainedMs - dt * 1.4);
          if (!blowHoldStart) cakeStage.classList.remove("is-blowing");
        }
        micRafId = requestAnimationFrame(monitorMic);
      }

      micRafId = requestAnimationFrame(monitorMic);
    } catch (_) {
      micToggleBtn.textContent = "Izin mikrofon ditolak — gunakan tombol tahan";
    }
  }

  function stopMicBlow() {
    micActive = false;
    if (micRafId) {
      cancelAnimationFrame(micRafId);
      micRafId = null;
    }
    if (micSource) {
      try { micSource.disconnect(); } catch (_) {}
      micSource = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micToggleBtn.classList.remove("is-active");
    micToggleBtn.textContent = "Atau tiup lewat mikrofon";
    micMeter.hidden = true;
    micPrivacyNote.hidden = true;
    micMeterFill.style.width = "0%";
  }

  micToggleBtn.addEventListener("click", () => {
    if (micActive) stopMicBlow();
    else enableMicBlow();
  });

  function extinguishCandles() {
    if (cakePhase !== "blow") return;
    cakePhase = "extinguished";
    stopMicBlow();
    stopHoldBlow(false);
    clearCakePhaseTimers();

    wishTimeText = formatCurrentClock();
    audio.playBlowOut();
    triggerHaptic([45, 65, 120], cakeScene);

    $("topBar").classList.add("is-dimmed");
    blowControls.hidden = true;
    ritualTitle.hidden = true;
    ritualTitle.textContent = "";
    ritualSub.textContent = "";
    candleCounter.textContent = "";

    const stageRect = cakeStage.getBoundingClientRect();

    candleGroups.forEach((group, idx) => {
      extinguishTimers.push(
        setTimeout(() => {
          group.classList.remove("is-lit");
          group.classList.add("is-smoking", "is-ember");

          const wickEl = group.querySelector(".candle-wick");
          if (wickEl) {
            const wickRect = wickEl.getBoundingClientRect();
            const wx = wickRect.left + wickRect.width / 2 - stageRect.left;
            const wy = wickRect.top - stageRect.top;
            spawnCakeSparks(wx, wy, 12, "ember");
          }
        }, idx * 65)
      );
    });

    extinguishTimers.push(
      setTimeout(() => {
        cakeStage.classList.remove("is-blowing");
        cakeStage.style.removeProperty("--blow-force");
        cakeScene.dataset.lit = "0";
        cakeScene.classList.add("is-extinguished-dark");
        setAmbient("blackout");
        setOverheadMode("retracted");
      }, 280)
    );

    extinguishTimers.push(
      setTimeout(() => {
        audio.setTrack("B");
        if (musicPausedForWish || !vinylStarted) {
          musicPausedForWish = false;
          showAudioPill();
          audio.startMusic(1900, "B").then(syncAudioPill);
        }
      }, 980)
    );

    extinguishTimers.push(
      setTimeout(() => {
        if (currentScene === "cake") {
          goToScene("peak");
        }
      }, 2300)
    );
  }

  const peakCakeBtn = $("peakCakeBtn");
  const wishTimestampEl = $("wishTimestamp");

  function playPeakReveal() {
    const stamp = wishTimeText || formatCurrentClock();
    const fullLine = `(${cfg.peak.wishPrefix} ${stamp}. ${cfg.peak.wishSuffix})`;
    typewriterReveal(wishTimestampEl, fullLine, 34);
    launchSoftConfetti();
  }

  peakCakeBtn.addEventListener("click", () => {
    triggerHaptic(18, peakCakeBtn);
    launchSoftConfetti();
  });

  $("toCardsBtn").addEventListener("click", () => {
    cardIndex = 0;
    updateCardStack();
    goToScene("cards");
  });

  function launchSoftConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const canvas = $("confettiCanvas");
    const peakSec = $("scene-peak");
    const rect = peakSec.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const colors = ["#f8f3ea", "#e6c387", "#d4b483", "#c9c2b8"];
    const pieces = Array.from({ length: 38 }, () => ({
      x: rect.width * (0.08 + Math.random() * 0.84),
      y: -14 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 0.85,
      vy: 0.75 + Math.random() * 1.15,
      w: 4.5 + Math.random() * 4,
      h: 7 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.07,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.9,
    }));

    const start = performance.now();
    function draw(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, rect.width, rect.height);
      let alive = false;

      pieces.forEach((p) => {
        p.x += p.vx + Math.sin(elapsed * 0.0025 + p.rot) * 0.35;
        p.y += p.vy;
        p.rot += p.vrot;
        if (elapsed > 2600) p.alpha = Math.max(0, p.alpha - 0.018);
        if (p.alpha > 0.01 && p.y < rect.height + 24) alive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (alive && elapsed < 4400) {
        requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, rect.width, rect.height);
      }
    }

    requestAnimationFrame(draw);
  }

  const MAX_LETTER_PAGES = 8;
  const cardDeck = $("cardDeck");
  const cardPrevBtn = $("cardPrevBtn");
  const cardNextBtn = $("cardNextBtn");
  const cardExtraActions = $("cardExtraActions");
  const letterCards = (cfg.letter.cards || [])
    .filter((c) => c && c.enabled !== false && (c.heading || c.body))
    .slice(0, MAX_LETTER_PAGES);
  let cardIndex = 0;
  let cardCooldown = false;

  function getLetterSignature() {
    return (cfg.letter.signature && cfg.letter.signature.trim()) || cfg.recipient.from;
  }

  function buildCardDeck() {
    cardDeck.innerHTML = "";

    letterCards.forEach((card, idx) => {
      const el = document.createElement("article");
      const isLastSheet = idx === letterCards.length - 1;
      const tearVariant = idx % 3;
      el.className = `stationery-card paper-tape-v${tearVariant}${isLastSheet ? " is-final-sheet" : ""}`;
      el.dataset.index = String(idx);

      el.innerHTML = `
        <span class="paper-washi-tape" aria-hidden="true"></span>
        <div class="paper-sheet paper-tear-v${tearVariant}">
          <span class="paper-fold-crease" aria-hidden="true"></span>
          <span class="paper-patina-ring" aria-hidden="true"></span>
          <div class="card-body-wrap">
            <h3 class="card-heading"></h3>
            <p class="card-text"></p>
            <p class="card-note" hidden></p>
          </div>
          ${
            isLastSheet
              ? `<span class="paper-wax-seal" aria-hidden="true" title="Segel surat">
                  <svg viewBox="0 0 36 36" width="32" height="32">
                    <defs>
                      <radialGradient id="waxSealGrad" cx="35%" cy="32%" r="70%">
                        <stop offset="0%" stop-color="#c95b4b" />
                        <stop offset="62%" stop-color="#96342a" />
                        <stop offset="100%" stop-color="#681f19" />
                      </radialGradient>
                    </defs>
                    <path d="M18 2 C23 1.5 29 4.5 32 9.5 C34.8 14.2 34.5 21 31.8 25.8 C28.6 31.2 22.8 34.4 17.2 34 C11 33.6 5.4 30.6 3.1 25.2 C0.9 20 1.8 13 5.2 8.2 C8.5 3.6 13.4 2.4 18 2 Z" fill="url(#waxSealGrad)" />
                    <circle cx="18" cy="18" r="11" fill="none" stroke="rgba(255,226,195,0.34)" stroke-width="1" />
                    <path d="M18 23.2 C18 23.2 12.2 19.4 12.2 15.6 C12.2 13.8 13.6 12.6 15.2 12.6 C16.4 12.6 17.4 13.3 18 14.3 C18.6 13.3 19.6 12.6 20.8 12.6 C22.4 12.6 23.8 13.8 23.8 15.6 C23.8 19.4 18 23.2 18 23.2 Z" fill="rgba(255,228,198,0.72)" />
                  </svg>
                </span>`
              : ""
          }
        </div>
      `;

      const headingEl = el.querySelector(".card-heading");
      const textEl = el.querySelector(".card-text");
      const noteEl = el.querySelector(".card-note");

      headingEl.textContent = card.heading || "";
      headingEl.hidden = !card.heading;
      textEl.textContent = card.body || "";

      if (card.note && card.note.trim()) {
        noteEl.textContent = card.note.trim();
        noteEl.hidden = false;
      }

      el.addEventListener("click", () => {
        if (didSwipeCard) return;
        if (idx === cardIndex && cardIndex < letterCards.length - 1) {
          stepCard(1);
        }
      });

      cardDeck.appendChild(el);
    });

    updateCardStack();
  }

  function updateCardStack() {
    const nodes = Array.from(cardDeck.querySelectorAll(".stationery-card"));
    nodes.forEach((el, idx) => {
      el.classList.remove("is-current", "is-next-1", "is-next-2", "is-hidden-back", "is-discarded");
      if (idx < cardIndex) el.classList.add("is-discarded");
      else if (idx === cardIndex) el.classList.add("is-current");
      else if (idx === cardIndex + 1) el.classList.add("is-next-1");
      else if (idx === cardIndex + 2) el.classList.add("is-next-2");
      else el.classList.add("is-hidden-back");
    });

    cardPrevBtn.hidden = cardIndex === 0;
    const isLast = cardIndex >= letterCards.length - 1;
    cardNextBtn.textContent = isLast ? "Tutup Tirai" : "Lembar Berikutnya";
    cardExtraActions.hidden = !isLast;
  }

  function stepCard(delta) {
    if (cardCooldown) return;
    const nextIdx = cardIndex + delta;
    if (nextIdx < 0 || nextIdx >= letterCards.length) return;

    cardCooldown = true;
    audio.playCardFlip();
    triggerHaptic(14);
    cardIndex = nextIdx;
    updateCardStack();

    setTimeout(() => {
      cardCooldown = false;
    }, 340);
  }

  let cardSwipeStartX = 0;
  let cardSwipeStartY = 0;
  let cardSwipeActive = false;
  let didSwipeCard = false;

  cardDeck.addEventListener("pointerdown", (e) => {
    if (currentScene !== "cards") return;
    cardSwipeStartX = e.clientX;
    cardSwipeStartY = e.clientY;
    cardSwipeActive = true;
    didSwipeCard = false;
  });

  cardDeck.addEventListener("pointerup", (e) => {
    if (!cardSwipeActive) return;
    cardSwipeActive = false;
    const dx = e.clientX - cardSwipeStartX;
    const dy = e.clientY - cardSwipeStartY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      didSwipeCard = true;
      if (dx < 0) stepCard(1);
      else stepCard(-1);
      setTimeout(() => {
        didSwipeCard = false;
      }, 60);
    }
  });

  cardDeck.addEventListener("pointercancel", () => {
    cardSwipeActive = false;
  });

  window.addEventListener("keydown", (e) => {
    if (currentScene !== "cards" || !letterModal.hidden) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stepCard(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepCard(-1);
    }
  });

  cardNextBtn.addEventListener("click", () => {
    if (cardIndex < letterCards.length - 1) {
      stepCard(1);
    } else {
      goToScene("end");
    }
  });

  cardPrevBtn.addEventListener("click", () => stepCard(-1));

  const letterModal = $("letterModal");

  function hydrateLetterModal() {
    $("modalLetterTitle").textContent = cfg.letter.title;
    $("modalLetterDate").textContent = `${cfg.recipient.fullName} · ${cfg.letter.date}`;
    $("modalLetterSignature").textContent = `— ${getLetterSignature()}`;

    const body = $("modalLetterBody");
    body.innerHTML = "";
    letterCards.forEach((c) => {
      const block = document.createElement("div");
      block.className = "archival-stanza";
      if (c.heading) {
        const h = document.createElement("h3");
        h.textContent = c.heading;
        block.appendChild(h);
      }
      const p = document.createElement("p");
      p.textContent = c.body || "";
      block.appendChild(p);
      if (c.note && c.note.trim()) {
        const note = document.createElement("p");
        note.className = "archival-note";
        note.textContent = c.note.trim();
        block.appendChild(note);
      }
      body.appendChild(block);
    });
  }

  function openLetterModal() {
    letterModal.hidden = false;
  }

  function closeLetterModal() {
    letterModal.hidden = true;
  }

  $("readAllBtn").addEventListener("click", openLetterModal);
  $("endSaveLetterBtn").addEventListener("click", openLetterModal);
  $("closeLetterModalBtn").addEventListener("click", closeLetterModal);
  letterModal.addEventListener("click", (e) => {
    if (e.target === letterModal) closeLetterModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !letterModal.hidden) {
      closeLetterModal();
    }
  });

  function wrapCanvasText(ctx, text, maxWidth) {
    const paragraphs = String(text || "").split("\n");
    const lines = [];
    paragraphs.forEach((para) => {
      const trimmed = para.trim();
      if (!trimmed) {
        lines.push("");
        return;
      }
      const words = trimmed.split(/\s+/);
      let current = "";
      words.forEach((word) => {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      });
      if (current) lines.push(current);
    });
    return lines;
  }

  async function exportLetterAsPng() {
    const btn = $("saveLetterPngBtn");
    const prevLabel = btn.textContent;
    btn.textContent = "Menyiapkan gambar...";
    btn.disabled = true;

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const width = 1080;
      const padX = 118;
      const contentWidth = width - padX * 2;
      const sysSans = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif';
      const handFont = '"Caveat", "Bradley Hand", "Segoe Print", cursive';

      const measureCanvas = document.createElement("canvas");
      const mctx = measureCanvas.getContext("2d");
      mctx.font = `500 40px ${handFont}`;

      let bodyHeight = 0;
      const prepared = letterCards.map((c) => {
        const lines = wrapCanvasText(mctx, c.body, contentWidth);
        const noteLines = c.note && c.note.trim() ? wrapCanvasText(mctx, c.note.trim(), contentWidth) : [];
        const h =
          (c.heading ? 56 : 0) +
          lines.length * 52 +
          (noteLines.length ? noteLines.length * 42 + 12 : 0) +
          44;
        bodyHeight += h;
        return { heading: c.heading, lines, noteLines };
      });

      const height = Math.max(1460, 380 + bodyHeight + 230);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#191614";
      ctx.fillRect(0, 0, width, height);

      const sheetLeft = 46;
      const sheetRight = width - 46;
      const sheetTop = 48;
      const sheetBottom = height - 48;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sheetLeft, sheetTop);
      for (let x = sheetLeft; x <= sheetRight; x += 28) {
        const jitter = ((x * 17) % 11) - 5;
        ctx.lineTo(x, sheetTop + jitter);
      }
      ctx.lineTo(sheetRight, sheetBottom);
      for (let x = sheetRight; x >= sheetLeft; x -= 28) {
        const jitter = ((x * 23) % 11) - 5;
        ctx.lineTo(x, sheetBottom + jitter);
      }
      ctx.closePath();

      const paperGrad = ctx.createLinearGradient(0, sheetTop, width, sheetBottom);
      paperGrad.addColorStop(0, "#faf3e4");
      paperGrad.addColorStop(0.5, "#f5ebd7");
      paperGrad.addColorStop(1, "#eee2ca");
      ctx.fillStyle = paperGrad;
      ctx.fill();
      ctx.clip();

      ctx.strokeStyle = "rgba(145, 118, 86, 0.14)";
      ctx.lineWidth = 1.5;
      for (let ly = 292; ly < sheetBottom - 70; ly += 52) {
        ctx.beginPath();
        ctx.moveTo(sheetLeft, ly);
        ctx.lineTo(sheetRight, ly);
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(176, 98, 86, 0.2)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX - 24, sheetTop);
      ctx.lineTo(padX - 24, sheetBottom);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#2b2119";
      ctx.font = `600 84px ${handFont}`;
      ctx.fillText(cfg.letter.title, padX, 184);

      ctx.fillStyle = "#7a6654";
      ctx.font = `400 22px ${sysSans}`;
      ctx.fillText(`${cfg.recipient.fullName} · ${cfg.letter.date}`, padX, 232);

      let y = 338;
      prepared.forEach((item) => {
        if (item.heading) {
          ctx.fillStyle = "#2b2119";
          ctx.font = `600 46px ${handFont}`;
          ctx.fillText(item.heading, padX, y);
          y += 56;
        }
        ctx.fillStyle = "#362b22";
        ctx.font = `500 40px ${handFont}`;
        item.lines.forEach((line) => {
          if (line) ctx.fillText(line, padX, y);
          y += 52;
        });
        if (item.noteLines.length) {
          y += 8;
          ctx.fillStyle = "#735f4d";
          ctx.font = `400 34px ${handFont}`;
          item.noteLines.forEach((line) => {
            ctx.fillText(line, padX + 8, y);
            y += 42;
          });
        }
        y += 44;
      });

      ctx.fillStyle = "#2b2119";
      ctx.font = `600 44px ${handFont}`;
      ctx.fillText(`— ${getLetterSignature()}`, padX, sheetBottom - 74);

      const sealX = sheetRight - 96;
      const sealY = sheetBottom - 88;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sealX, sealY, 34, 0, Math.PI * 2);
      ctx.fillStyle = "#91352b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sealX, sealY, 26, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 224, 196, 0.36)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sealX, sealY - 14);
      ctx.quadraticCurveTo(sealX + 9, sealY, sealX, sealY + 12);
      ctx.quadraticCurveTo(sealX - 9, sealY, sealX, sealY - 14);
      ctx.fillStyle = "rgba(255, 232, 208, 0.62)";
      ctx.fill();
      ctx.restore();
      ctx.restore();

      ctx.save();
      ctx.translate(width / 2, sheetTop + 4);
      ctx.rotate(-0.025);
      ctx.fillStyle = "rgba(218, 190, 142, 0.78)";
      ctx.fillRect(-104, -22, 208, 44);
      ctx.strokeStyle = "rgba(136, 104, 62, 0.25)";
      ctx.lineWidth = 2;
      ctx.strokeRect(-104, -22, 208, 44);
      ctx.restore();

      const safeName = cfg.recipient.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "ulang-tahun";
      const link = document.createElement("a");
      link.download = `surat-ulang-tahun-${safeName}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();

      triggerHaptic(20);
      btn.textContent = "Gambar Tersimpan";
      setTimeout(() => {
        btn.textContent = prevLabel;
        btn.disabled = false;
      }, 1500);
    } catch (_) {
      btn.textContent = prevLabel;
      btn.disabled = false;
    }
  }

  $("saveLetterPngBtn").addEventListener("click", exportLetterAsPng);

  let endSlideIdx = 0;
  let endSlideTimer = null;

  function renderEndMeta() {
    const stamp = wishTimeText || formatCurrentClock();
    $("endMeta").textContent = `${cfg.recipient.birthDateLabel} ${cfg.recipient.yearLabel} · ${stamp}`;
  }

  function startEndSlideshow() {
    stopEndSlideshow();
    const slides = Array.from(document.querySelectorAll(".end-photo-slide"));
    if (!slides.length) return;

    endSlideIdx = 0;
    slides.forEach((s, i) => s.classList.toggle("is-visible", i === 0));

    if (slides.length > 1) {
      endSlideTimer = setInterval(() => {
        slides[endSlideIdx].classList.remove("is-visible");
        endSlideIdx = (endSlideIdx + 1) % slides.length;
        slides[endSlideIdx].classList.add("is-visible");
      }, 4800);
    }
  }

  function stopEndSlideshow() {
    if (endSlideTimer) {
      clearInterval(endSlideTimer);
      endSlideTimer = null;
    }
  }

  $("relightBtn").addEventListener("click", () => {
    goToScene("cake");
  });

  $("restartAllBtn").addEventListener("click", () => {
    lampIsLit = false;
    lampEverLit = false;
    vinylStarted = false;
    musicPausedForWish = false;
    if (lampRevealTimer) {
      clearTimeout(lampRevealTimer);
      lampRevealTimer = null;
    }
    clearVinylTimers();
    setAllBulbsLit(false);

    lampScene.classList.remove("is-lit");
    setLampNextButtonVisible(false);
    syncLampCopy();

    turntableStage.classList.remove("is-spinning");
    vinylSongLine.classList.remove("is-visible");
    playVinylBtn.hidden = true;
    toGalleryBtn.hidden = true;
    toGalleryBtn.classList.remove("is-visible");

    audio.pauseMusic();
    audio.setTrack("A");
    syncAudioPill();
    goToScene("pin");
  });

  hydrateContent();

  const params = new URLSearchParams(window.location.search);
  const startScene = params.get("scene");
  if (startScene && SCENES.includes(startScene)) {
    if (startScene !== "pin" && startScene !== "lamp") {
      lampIsLit = true;
      lampEverLit = true;
      setAllBulbsLit(true);
      lampScene.classList.add("is-lit");
      setLampNextButtonVisible(true);
      if (startScene === "peak" || startScene === "cards" || startScene === "end") {
        audio.setTrack("B");
      }
      showAudioPill();
    }
    if (startScene === "gallery") renderGallerySlide(0, false);
    goToScene(startScene);
  } else {
    goToScene("pin");
  }
})();
