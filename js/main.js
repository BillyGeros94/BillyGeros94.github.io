/* Portfolio alpha: small, independent behaviours, one function each. */
(function () {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Theme: system / dark / light ---------- */
  function initTheme() {
    const buttons = document.querySelectorAll("[data-theme-set]");
    const mark = (theme) =>
      buttons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.themeSet === theme)));

    mark(root.getAttribute("data-theme"));
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        const theme = b.dataset.themeSet;
        root.setAttribute("data-theme", theme);
        localStorage.setItem("theme", theme);
        mark(theme);
        document.dispatchEvent(new Event("themechange"));
      })
    );
    // when the OS theme flips while "system" is chosen, colours change: tell the canvas
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () =>
      document.dispatchEvent(new Event("themechange"))
    );
  }

  /* ---------- Menu (phones and tablets) ---------- */
  function initMenu() {
    const toggle = document.querySelector("[data-menu-toggle]");
    const menu = document.querySelector("[data-menu]");
    if (!toggle || !menu) return;
    const label = toggle.querySelector("[data-menu-label]");
    const set = (open) => {
      root.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      label.textContent = open ? "Close" : "Menu";
      menu.inert = !open;
    };
    set(false);
    toggle.addEventListener("click", () => set(!root.classList.contains("menu-open")));
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => set(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && root.classList.contains("menu-open")) { set(false); toggle.focus(); }
    });
    // close it if the window grows past the tablet layout
    window.matchMedia("(min-width: 1081px)").addEventListener("change", (m) => { if (m.matches) set(false); });
  }

  /* ---------- Local time in Livadeia (Europe/Athens) ---------- */
  function initClock() {
    const nodes = document.querySelectorAll("[data-clock]");
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit" });
    const zone = () => {
      const now = new Date();
      const athens = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Athens" }));
      const utc = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
      return Math.round((athens - utc) / 36e5) === 3 ? "EEST" : "EET";
    };
    const tick = () => {
      const text = fmt.format(new Date()) + " " + zone();
      nodes.forEach((n) => (n.textContent = text));
    };
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- Visit counting (own Cloudflare Worker, see Documents\Portfolio\site-analytics) ----------
     Off while ANALYTICS_URL is empty. No cookies; one small record per page view.
     Open the site once with ?notrack to stop counting your own browser (?track undoes it). */
  const ANALYTICS_URL = "https://site-analytics.billymatrix7.workers.dev/hit";
  function initAnalytics() {
    if (!ANALYTICS_URL || location.hostname !== "billygeros94.github.io") return;
    const params = new URLSearchParams(location.search);
    if (params.has("notrack")) localStorage.setItem("no-analytics", "1");
    if (params.has("track")) localStorage.removeItem("no-analytics");
    if (localStorage.getItem("no-analytics")) return;
    if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;
    const body = JSON.stringify({
      p: location.pathname,
      r: document.referrer,
      s: params.get("ref") || params.get("utm_source") || "",
      w: window.innerWidth,
    });
    const blob = new Blob([body], { type: "text/plain" });
    if (!(navigator.sendBeacon && navigator.sendBeacon(ANALYTICS_URL, blob))) {
      fetch(ANALYTICS_URL, { method: "POST", body, keepalive: true, mode: "no-cors" }).catch(() => {});
    }
  }

  /* ---------- Football page: live record numbers from the project's repository ----------
     The football workflow writes results/live_record.json after each update. If it cannot be
     loaded or looks wrong, the block stays hidden and the page reads as before. */
  const LIVE_RECORD_URL = "https://raw.githubusercontent.com/BillyGeros94/football-odds-predictor/main/results/live_record.json";
  function initLiveRecord() {
    const box = document.querySelector("[data-live-record]");
    if (!box) return;
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 8000);
    fetch(LIVE_RECORD_URL, { cache: "no-cache", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const ll = d && d.log_loss;
        const nums = ll && [ll.model, ll.market_prematch, ll.market_closing];
        if (!d || !(d.matches_scored > 0) || !nums || !nums.every((v) => Number.isFinite(v) && v > 0 && v < 3)) return;
        const set = (key, text) => { const el = box.querySelector(`[data-live="${key}"]`); if (el) el.textContent = text; };
        set("model", ll.model.toFixed(4));
        set("market_prematch", ll.market_prematch.toFixed(4));
        set("market_closing", ll.market_closing.toFixed(4));
        set("matches_scored", String(d.matches_scored));
        const day = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
        box.querySelector("[data-live-note]").textContent =
          `Matches played ${day(d.first_match)} – ${day(d.last_match)}. Updated ${day(String(d.updated_utc).slice(0, 10))} ` +
          `by the project's workflow. Early numbers move a lot; they settle over a few hundred matches.`;
        box.hidden = false;
      })
      .catch(() => {});
  }

  /* ---------- Numbers that change with time (the HTML holds a fallback) ---------- */
  function initDates() {
    const now = new Date();
    document.querySelectorAll("[data-year]").forEach((n) => (n.textContent = now.getFullYear()));
    // school years taught: a new one starts each September (2022/23 is the first)
    document.querySelectorAll("[data-teaching-since]").forEach((n) => {
      const since = Number(n.dataset.teachingSince);
      const years = now.getFullYear() - since + (now.getMonth() >= 8 ? 1 : 0);
      n.textContent = String(years).padStart(2, "0");
    });
  }

  /* ---------- Reveal on scroll, staggered inside each group ---------- */
  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    // stagger: index among .reveal siblings
    items.forEach((el) => {
      const siblings = Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"));
      el.style.setProperty("--d", Math.min(siblings.indexOf(el), 8) * 0.07 + "s");
    });
    if (!("IntersectionObserver" in window) || reduceMotion) {
      items.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Hero: a big word rises from behind the cards on hover ---------- */
  function initGhostWord() {
    const ghost = document.querySelector(".ghost");
    const word = document.querySelector("[data-ghost]");
    if (!ghost || !word) return;
    let hideTimer;
    const show = (text) => {
      clearTimeout(hideTimer);
      if (ghost.classList.contains("is-on") && word.textContent !== text) {
        // swap words: drop the old one first, then raise the new one
        ghost.classList.remove("is-on");
        hideTimer = setTimeout(() => { word.textContent = text; ghost.classList.add("is-on"); }, 180);
      } else {
        word.textContent = text;
        ghost.classList.add("is-on");
      }
    };
    const hide = () => { hideTimer = setTimeout(() => ghost.classList.remove("is-on"), 120); };
    const cards = document.querySelectorAll("[data-word]");
    cards.forEach((card) => {
      card.addEventListener("mouseenter", () => show(card.dataset.word));
      card.addEventListener("mouseleave", hide);
      card.addEventListener("focus", () => show(card.dataset.word));
      card.addEventListener("blur", hide);
    });

    // Touch screens cannot hover: cycle through the words while the hero is on screen
    if (!window.matchMedia("(hover: none)").matches) return;
    const words = Array.from(cards, (c) => c.dataset.word);
    if (reduceMotion) { show(words[0]); return; }
    let i = 0, timer = 0;
    const next = () => { show(words[i % words.length]); i += 1; };
    new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) { next(); timer = setInterval(next, 2400); }
    }).observe(ghost);
  }

  /* ---------- Work strip: drag, buttons, counter ---------- */
  function initStrip() {
    const strip = document.querySelector("[data-strip]");
    if (!strip) return;
    const items = Array.from(strip.children);
    const indexEl = document.querySelector("[data-strip-index]");
    const step = () => items[1].offsetLeft - items[0].offsetLeft;

    const current = () => Math.round(strip.scrollLeft / step());
    const update = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      const i = strip.scrollLeft >= max - 4 ? items.length - 1 : current();
      indexEl.textContent = String(i + 1).padStart(2, "0");
    };
    strip.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });

    const go = (dir) => strip.scrollTo({ left: (current() + dir) * step(), behavior: "smooth" });
    document.querySelector("[data-strip-prev]").addEventListener("click", () => go(-1));
    document.querySelector("[data-strip-next]").addEventListener("click", () => go(1));
    strip.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });

    // Drag with the mouse (touch already scrolls natively).
    // The cards are links, and browsers start their own link drag on them, which steals the
    // mouse mid-gesture. So: no native drag, pointer capture, and snapping turned off until
    // the settle animation has finished.
    items.forEach((a) => a.setAttribute("draggable", "false"));
    strip.addEventListener("dragstart", (e) => e.preventDefault());

    let startX = 0, startScroll = 0, lastX = 0, lastT = 0, velocity = 0;
    let down = false, moved = false, frame = 0, settleTimer = 0, held = null;

    const endDrag = () => {
      strip.classList.remove("is-dragging");
      clearTimeout(settleTimer);
    };
    // the grabbed card keeps its hover look while the strip holds the mouse
    const letGo = () => { if (held) held.classList.remove("is-held"); held = null; };

    strip.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      e.preventDefault();                       // no text selection, no native drag
      endDrag();
      strip.scrollTo({ left: strip.scrollLeft }); // stop any running settle animation
      down = true; moved = false;
      startX = lastX = e.clientX; lastT = e.timeStamp; velocity = 0;
      startScroll = strip.scrollLeft;
    });

    strip.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        strip.classList.add("is-dragging");
        held = e.target.closest(".project");
        if (held) held.classList.add("is-held");
        strip.setPointerCapture(e.pointerId); // only now, so a plain click still reaches the link
      }
      if (!moved) return;
      const dt = e.timeStamp - lastT;
      if (dt > 0) velocity = 0.8 * ((e.clientX - lastX) / dt) + 0.2 * velocity; // px per ms
      lastX = e.clientX; lastT = e.timeStamp;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { strip.scrollLeft = startScroll - dx; });
    });

    const release = (e) => {
      if (!down) return;
      down = false;
      if (strip.hasPointerCapture(e.pointerId)) strip.releasePointerCapture(e.pointerId);
      letGo();
      if (!moved) return;
      setTimeout(() => { moved = false; }, 0); // after the click that follows this release
      cancelAnimationFrame(frame);
      // a quick flick moves one project in the flick direction, otherwise settle on the nearest
      const from = Math.round(startScroll / step());
      let target = current();
      if (Math.abs(velocity) > 0.35 && target === from) target = from - Math.sign(velocity);
      target = Math.max(0, Math.min(items.length - 1, target));
      strip.scrollTo({ left: target * step(), behavior: "smooth" });
      // turn snapping back on only once the smooth scroll has landed
      strip.addEventListener("scrollend", endDrag, { once: true });
      settleTimer = setTimeout(endDrag, 900);
    };
    strip.addEventListener("pointerup", release);
    strip.addEventListener("pointercancel", release);

    // a drag must not open the project link
    strip.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  /* ---------- About: the paragraph fills in word by word as you scroll ---------- */
  function initFillText() {
    const el = document.querySelector("[data-fill]");
    if (!el) return;
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => '<span class="w">' + w + "</span>").join(" ");
    const spans = el.querySelectorAll(".w");
    if (reduceMotion) { spans.forEach((s) => s.classList.add("on")); return; }

    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the top reaches 85% of the screen, 1 when the bottom reaches 45%
      const start = vh * 0.85, end = vh * 0.45;
      const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const n = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle("on", i < n));
    };
    window.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    update();
  }

  /* ---------- Copy email ---------- */
  function initCopy() {
    document.querySelectorAll("[data-copy]").forEach((btn) => {
      const label = btn.querySelector("[data-copy-label]");
      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          label.textContent = "Copied ✓";
        } catch {
          label.textContent = btn.dataset.copy;
        }
        setTimeout(() => (label.textContent = "Copy email"), 2200);
      });
    });
  }

  /* ---------- Fig. 01: noisy points, then a fitted curve draws through them ---------- */
  function initSignal() {
    const canvas = document.querySelector("[data-signal]");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const fitLabel = document.querySelector("[data-signal-fit]");
    const N = 120;
    let W = 0, H = 0, dpr = 1, colours = {}, points = [], t0 = 0, visible = true, mouse = null, raf = 0;

    const truth = (x, phase) => 0.5 + 0.24 * Math.sin(2 * Math.PI * (x * 1.15) + phase) * (0.75 + 0.25 * Math.cos(3 * x));
    const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

    /* A real model: least-squares polynomial regression on the noisy points.
       It never sees the hidden wave, only the points, and the line drawn is its prediction. */
    const DEGREE = 5;   // chosen over 4–7 on 300 simulated datasets: least overfitting, smallest worst-case gap
    function polyFit(pts) {
      const k = DEGREE + 1;
      const A = Array.from({ length: k }, () => new Array(k + 1).fill(0));   // normal equations [XᵀX | Xᵀy]
      pts.forEach((p) => {
        const t = 2 * p.x - 1;                       // scale x to [-1, 1] to keep the system well conditioned
        const pw = [1];
        for (let i = 1; i < k; i++) pw.push(pw[i - 1] * t);
        for (let i = 0; i < k; i++) {
          for (let j = 0; j < k; j++) A[i][j] += pw[i] * pw[j];
          A[i][k] += pw[i] * p.y;
        }
      });
      for (let c = 0; c < k; c++) {                  // Gaussian elimination with partial pivoting
        let best = c;
        for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
        [A[c], A[best]] = [A[best], A[c]];
        for (let r = 0; r < k; r++) {
          if (r === c) continue;
          const f = A[r][c] / A[c][c];
          for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j];
        }
      }
      const coef = A.map((row, i) => row[k] / row[i]);
      return (x) => { const t = 2 * x - 1; let y = 0; for (let i = k - 1; i >= 0; i--) y = y * t + coef[i]; return y; };
    }

    let phase = 0.6, model = (x) => truth(x, phase);
    function newData() {
      phase = 0.3 + Math.random() * 1.2;
      points = Array.from({ length: N }, (_, i) => {
        const x = (i + Math.random() * 0.8) / N;
        return { x, y: truth(x, phase) + gauss() * 0.06, wob: Math.random() * Math.PI * 2 };
      });
      model = polyFit(points);
      // r² of the fitted model on the points it was fitted to: an honest number, not decoration
      const mean = points.reduce((s, p) => s + p.y, 0) / N;
      const ssTot = points.reduce((s, p) => s + (p.y - mean) ** 2, 0);
      const ssRes = points.reduce((s, p) => s + (p.y - model(p.x)) ** 2, 0);
      if (fitLabel) fitLabel.textContent = "fit · r² " + (1 - ssRes / ssTot).toFixed(2);
      t0 = performance.now();
    }

    const highContrast = matchMedia("(forced-colors: active)");
    function readColours() {
      const cs = getComputedStyle(root);
      if (highContrast.matches) {
        // Windows High Contrast does not recolour canvas pixels: draw in the system text colour
        const sys = getComputedStyle(canvas).color;
        colours = { text: sys, muted: sys, line: sys };
        return;
      }
      colours = { text: cs.getPropertyValue("--text").trim(), muted: cs.getPropertyValue("--muted").trim(), line: cs.getPropertyValue("--line").trim() };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // plot area inside the card
    const pad = () => ({ l: 24, r: 24, t: 28, b: 58 });
    const px = (x) => { const p = pad(); return p.l + x * (W - p.l - p.r); };
    const py = (y) => { const p = pad(); return p.t + (1 - y) * (H - p.t - p.b); };

    function draw(now) {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);

      // faint horizontal guides
      ctx.strokeStyle = colours.line; ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = Math.round(py(g / 4)) + 0.5;
        ctx.beginPath(); ctx.moveTo(px(0), y); ctx.lineTo(px(1), y); ctx.stroke();
      }

      // points: appear left to right, wobble slightly, brighten near the cursor
      const appear = Math.min(1, t / 1.2);
      points.forEach((p) => {
        if (p.x > appear) return;
        const x = px(p.x), y = py(p.y + Math.sin(now / 900 + p.wob) * 0.006);
        let r = 1.6, a = 0.55;
        if (mouse) {
          const d = Math.hypot(mouse.x - x, mouse.y - y);
          if (d < 70) { const k = 1 - d / 70; r += k * 1.8; a += k * 0.45; }
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = colours.muted;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      // fitted curve draws in after the points
      const draw01 = Math.min(1, Math.max(0, (t - 1.2) / 2.2));
      const eased = 1 - Math.pow(1 - draw01, 3);
      if (eased > 0) {
        ctx.strokeStyle = colours.text; ctx.lineWidth = 1.5;
        ctx.beginPath();
        const steps = 200;
        for (let i = 0; i <= steps * eased; i++) {
          const x = i / steps;
          const X = px(x), Y = py(model(x));
          i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        }
        ctx.stroke();
        // leading dot
        const xe = eased, Xe = px(xe), Ye = py(model(xe));
        ctx.fillStyle = colours.text;
        ctx.beginPath(); ctx.arc(Xe, Ye, 3, 0, Math.PI * 2); ctx.fill();
      }

      // hold, then start again with new noise
      if (t > 9) newData();
      if (visible && !reduceMotion) raf = requestAnimationFrame(draw);
    }

    canvas.parentElement.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    canvas.parentElement.addEventListener("pointerleave", () => (mouse = null));

    readColours(); resize(); newData();
    window.addEventListener("resize", () => { resize(); if (reduceMotion) draw(t0 + 9000 - 1); });
    document.addEventListener("themechange", () => requestAnimationFrame(() => { readColours(); if (reduceMotion) draw(t0 + 9000 - 1); }));

    if (reduceMotion) { draw(t0 + 8000); return; }
    // only animate while the card is on screen
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(draw);
    }).observe(canvas);
  }

  // Easter egg for anyone who opens the browser console
  function initConsoleNote() {
    console.log(
      "%cBy order of the Peaky Blinders.%c\n\nNo snooping in the source, mate. If you like what you see, talk to me instead:\nhttps://billygeros94.github.io/#contact",
      "font: italic 22px 'Instrument Serif', Georgia, serif;",
      "font: 12px 'Geist Mono', ui-monospace, monospace; color: #8d8c87;"
    );
  }

  // Easter egg: click the name in the footer for what's playing while I code.
  // The Spotify player loads only when the pop-up opens, and closing it removes the player (and stops the music).
  function initNowPlaying() {
    // one song at random each time, never the same one twice in a row (titles are HTML-escaped)
    const SONGS = [
      { title: "Rock &amp; Roll Queen", by: "The Subways · Young for Eternity · 2005", id: "75lw5aYrDq0TJsbkqCPRIJ" },
      { title: "Do I Wanna Know?", by: "Arctic Monkeys · AM · 2013", id: "5FVd6KXrgO9B3JPmC8OPst" },
      { title: "Club Foot", by: "Kasabian · Kasabian · 2004", id: "6C0xucNj75wRdlejwWIEW1" },
      { title: "Back in Black", by: "AC/DC · Back in Black · 1980", id: "08mG3Y1vljYA6bvDt4Wqkj" },
      { title: "Lonely Boy", by: "The Black Keys · El Camino · 2011", id: "5G1sTBGbZT5o4PNRc75RKI" },
      { title: "Supersonic", by: "Oasis · Definitely Maybe · 1994", id: "1ARsfVEoLWiJaikVJtvjDu" },
      { title: "Jerk It Out", by: "Caesars · Love for the Streets · 2002", id: "5XMjXjwCkJVmk0AHm7z8IV" },
    ];
    let open = null, last = -1;
    function pick() {
      let i;
      do { i = Math.floor(Math.random() * SONGS.length); } while (i === last && SONGS.length > 1);
      last = i;
      return SONGS[i];
    }
    function hide() {
      if (!open) return;
      const el = open; open = null;
      el.classList.remove("on");
      setTimeout(() => el.remove(), 900);
    }
    function show() {
      if (open) return;
      open = document.createElement("div");
      open.className = "np";
      open.setAttribute("role", "dialog");
      const song = pick();
      open.setAttribute("aria-label", "Now playing");
      const tap = matchMedia("(hover: none)").matches;
      const line = /[?!]$/.test(song.title) ? song.title : song.title + ".";
      open.innerHTML = '<div class="np-inner"><span class="np-label">Livadeia · now playing</span>' +
        '<p class="np-line">' + line + '</p><span class="np-by">' + song.by + '</span>' +
        '<div class="np-player"><iframe title="' + song.title + ' on Spotify" src="https://open.spotify.com/embed/track/' + song.id + '?theme=0" loading="lazy" ' +
        'allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>' +
        '<span class="np-hint">' + (tap ? "tap outside" : "click outside or press Esc") + ' · <button type="button" class="np-close">close</button></span></div>';
      document.body.appendChild(open);
      requestAnimationFrame(() => requestAnimationFrame(() => open && open.classList.add("on")));
      open.addEventListener("click", (e) => { if (e.target === open || e.target.classList.contains("np-close")) hide(); });
      open.querySelector(".np-close").focus({ preventScroll: true });
    }
    document.querySelectorAll("[data-egg]").forEach((el) => el.addEventListener("click", show));
    document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") hide(); });
  }

  // Easter eggs sharing one small toast in the corner:
  //   flick the theme switch 5 times within 4 s -> booked (yellow card); do it again -> second yellow (red)
  //   open all five case studies -> mission passed (once)
  function initToasts() {
    const region = document.createElement("div");
    region.className = "toast-region";
    region.setAttribute("role", "status");          // screen readers announce each toast
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
    let timer = 0;
    function toast(html) {
      clearTimeout(timer);
      region.innerHTML = '<div class="toast">' + html + "</div>";
      const t = region.firstChild;
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("on")));
      timer = setTimeout(() => {
        t.classList.remove("on");
        setTimeout(() => { if (region.firstChild === t) region.innerHTML = ""; }, 500);
      }, 4500);
    }
    const say = (label, text, card) =>
      (card ? '<span class="toast-card toast-' + card + '" aria-hidden="true"></span>' : "") +
      '<span><span class="toast-label">' + label + "</span>" + text + "</span>";

    let last = root.getAttribute("data-theme"), flips = [], bookings = 0;
    document.querySelectorAll("[data-theme-set]").forEach((b) =>
      b.addEventListener("click", () => {
        const theme = b.dataset.themeSet;
        if (theme === last) return;
        last = theme;
        const now = Date.now();
        flips = flips.filter((t) => now - t < 4000).concat(now);
        if (flips.length < 5) return;
        flips = [];
        bookings += 1;
        if (bookings === 1) toast(say("Booked", "Persistent theme-switching.", "yellow"));
        else { toast(say("Second yellow", "Off you go.", "red")); bookings = 0; }
      })
    );

    // GTA-style "mission passed" once a visitor has opened all four case studies.
    // Progress stays in their own browser (localStorage); it shows once, ever.
    const CASES = ["football", "rag", "movies", "ab-test", "foliolab"];
    const here = (location.pathname.match(/work\/([a-z-]+)(\.html)?\/?$/) || [])[1];
    if (CASES.includes(here)) {
      try {
        const seen = new Set(JSON.parse(localStorage.getItem("cases-read") || "[]"));
        seen.add(here);
        localStorage.setItem("cases-read", JSON.stringify([...seen]));
        if (CASES.every((c) => seen.has(c)) && !localStorage.getItem("mission-passed")) {
          localStorage.setItem("mission-passed", "1");
          setTimeout(() => toast(say("Mission passed", "All five case studies read. Respect +")), 1500);
        }
      } catch (e) { /* storage blocked: no mission, nothing breaks */ }
    }
  }

  initConsoleNote();
  initNowPlaying();
  initToasts();
  initTheme();
  initMenu();
  initClock();
  initDates();
  initAnalytics();
  initLiveRecord();
  initReveal();
  initGhostWord();
  initStrip();
  initFillText();
  initCopy();
  initSignal();
})();
