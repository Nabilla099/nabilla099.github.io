// KH — main.js (tema pink-putih)
// Audit anti-glitch 19 Des 2026: MutationObserver kartu DIHAPUS (dulu ia
// memicu dirinya sendiri lewat style animationDelay/transform tilt,
// kartu jadi pop berulang/glitch). Animasi kartu kini dipanggil eksplisit
// dari katalog. Hero stack tidak lagi render ulang (animasi float tidak
// restart, gambar crossfade satu-satu). Tiap init dibungkus try/catch
// supaya satu error tidak mematikan sisanya / menyembunyikan gambar.
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);
const SMOOTH = REDUCED ? "auto" : "smooth";

document.addEventListener("DOMContentLoaded", () => {
  if (SAVE_DATA) document.body.classList.add("save-data");
  [initSplash, initMobileMenu, initDescription, initCatalog, initCarousel,
   initCarouselAuto, initLightbox, initDownloadButtons, initHeroStack,
   initImageLoaded, initImageFallback, initImageProtection, initReveal,
   initScrollFx, initRipple, initCountUp, initTilt,
  ].forEach((fn) => { try { fn(); } catch (e) { /* lanjut init lain */ } });
});

/* ---------- Splash masuk web: ±1,8 dtk beranda, lebih singkat di
   halaman lain / reduced-motion / Save-Data, lalu dibuang dari DOM.
   Pemilik minta loading "lebih sedikit lama dan lebih bagus"
   (19 Des 2026) — sebelumnya cuma 450ms, nyaris tak terlihat. --- */
function initSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  const home = location.pathname === "/" || location.pathname.endsWith("/index.html");
  const wait = (REDUCED || SAVE_DATA) ? 350 : home ? 1800 : 950;
  let gone = false;
  const hide = () => {
    if (gone) return;
    gone = true;
    splash.classList.add("splash-hide");
    setTimeout(() => splash.remove(), 650);
  };
  setTimeout(hide, wait);
  splash.addEventListener("click", hide); // ketuk = lewati
  window.addEventListener("pageshow", (e) => { if (e.persisted) hide(); });
}

/* ---------- Menu mobile ---------- */
function initMobileMenu() {
  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;
  const setOpen = (open) => {
    nav.classList.toggle("open", open);
    toggle.classList.toggle("active", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  };
  toggle.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); toggle.focus(); }
  });
  let rt = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (innerWidth > 860) setOpen(false); }, 150);
  }, { passive: true });
}

/* ---------- Deskripsi: format rapi + buka-tutup ---------- */
function initDescription() {
  const box = document.getElementById("desc-box");
  const body = document.getElementById("desc-body");
  const toggle = document.getElementById("desc-toggle");
  if (!box || !body || !toggle) return;

  const raw = body.textContent.replace(/\r\n?/g, "\n").trim();
  body.textContent = "";
  raw.split(/\n\s*\n/).forEach((para) => {
    const lines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    if (lines.every((l) => /^[━─=_-]{6,}$/.test(l))) {
      body.appendChild(document.createElement("hr"));
      return;
    }
    const p = document.createElement("p");
    lines.forEach((line, i) => {
      if (/^[━─=_-]{6,}$/.test(line)) return;
      const hash = line.match(/^(.*?)([0-9a-fA-F]{40,})\s*$/);
      if (hash) {
        if (hash[1]) p.appendChild(document.createTextNode(hash[1]));
        const code = document.createElement("code");
        code.textContent = hash[2];
        code.title = "Klik untuk menyalin";
        code.style.cursor = "pointer";
        code.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(hash[2]);
            code.textContent = "✓ Tersalin!";
            setTimeout(() => { code.textContent = hash[2]; }, 1400);
          } catch (e) { /* clipboard tidak tersedia: diam saja */ }
        });
        p.appendChild(code);
      } else {
        p.appendChild(document.createTextNode(line));
      }
      if (i < lines.length - 1) p.appendChild(document.createElement("br"));
    });
    if (p.textContent.trim()) body.appendChild(p);
  });

  let userToggled = false;
  const setToggleLabel = (open) => {
    toggle.innerHTML = (open ? "Tutup deskripsi " : "Baca selengkapnya ") +
      '<span class="chev" aria-hidden="true">▾</span>';
    toggle.setAttribute("aria-expanded", String(open));
  };
  // Lipat hanya kalau memang panjang; diukur ulang saat layar berubah
  // ukuran (rotasi HP) selama pengguna belum membuka/menutup sendiri.
  const evaluate = () => {
    if (userToggled) return;
    box.classList.remove("desc-collapsed");
    toggle.hidden = true;
    const collapsedH = innerWidth <= 520 ? 300 : 340;
    if (body.scrollHeight > collapsedH + 60) {
      box.classList.add("desc-collapsed");
      toggle.hidden = false;
      setToggleLabel(false);
    }
  };
  evaluate();
  let rt = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rt); rt = setTimeout(evaluate, 200);
  }, { passive: true });
  toggle.addEventListener("click", () => {
    userToggled = true;
    const open = box.classList.toggle("desc-collapsed") === false;
    setToggleLabel(open);
    if (!open) box.scrollIntoView({ behavior: SMOOTH, block: "start" });
  });
}

/* ---------- Animasi kartu: dipanggil EKSPLISIT, tanpa observer ---------- */
function animateCards(visible) {
  if (REDUCED || !visible.length) return;
  visible.forEach((c) => {
    c.classList.add("in"); // jangan sampai reveal menyembunyikannya lagi
    c.style.transitionDelay = "";
    clearTimeout(c._popTimer);
    c.classList.remove("pop");
  });
  void visible[0].offsetWidth; // satu reflow untuk restart animasi
  visible.forEach((c, n) => {
    c.style.setProperty("--pop-delay", Math.min(n, 8) * 45 + "ms");
    c.classList.add("pop");
    c._popTimer = setTimeout(() => {
      c.classList.remove("pop");
      c.style.removeProperty("--pop-delay");
    }, 1250);
  });
}

/* ---------- Katalog: cari + filter + pagination ---------- */
function initCatalog() {
  const cards = Array.from(document.querySelectorAll(".game-card[data-category]"));
  if (!cards.length) return;
  const searchInput = document.getElementById("game-search");
  const chips = Array.from(document.querySelectorAll(".chip-btn"));
  const empty = document.getElementById("empty-state");
  const paginationEl = document.getElementById("pagination");
  const countEl = document.getElementById("result-count");
  const PAGE_SIZE = 9;
  let currentPage = 1;

  const activeFilter = () => {
    const a = chips.find((c) => c.classList.contains("active"));
    return a ? a.getAttribute("data-filter") : "all";
  };
  function getFiltered() {
    const q = (searchInput?.value || "").trim().toLowerCase();
    const filter = activeFilter();
    return cards.filter((card) => {
      const cats = (card.getAttribute("data-category") || "").split(",").map((s) => s.trim()).filter(Boolean);
      const matchCat = filter === "all" || cats.includes(filter);
      const hay = (card.getAttribute("data-search") || "").toLowerCase();
      return matchCat && (!q || hay.includes(q));
    });
  }
  function syncUrl() {
    const u = new URL(window.location.href);
    const f = activeFilter(), q = (searchInput?.value || "").trim();
    f === "all" ? u.searchParams.delete("cat") : u.searchParams.set("cat", f);
    q ? u.searchParams.set("q", q) : u.searchParams.delete("q");
    currentPage > 1 ? u.searchParams.set("page", currentPage) : u.searchParams.delete("page");
    history.replaceState(null, "", u);
  }
  function renderPagination(totalPages) {
    if (!paginationEl) return;
    paginationEl.innerHTML = "";
    if (totalPages <= 1) return;
    const mk = (label, page, opts = {}) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "page-btn" + (opts.active ? " active" : "");
      b.textContent = label;
      b.disabled = !!opts.disabled;
      if (opts.active) b.setAttribute("aria-current", "page");
      if (opts.label) b.setAttribute("aria-label", opts.label);
      b.addEventListener("click", () => {
        currentPage = page;
        update(true);
        syncUrl();
        document.getElementById("koleksi")?.scrollIntoView({ behavior: SMOOTH });
      });
      paginationEl.appendChild(b);
    };
    mk("‹ Sebelumnya", currentPage - 1, { disabled: currentPage === 1 });
    // Ringkas bila halaman banyak: 1 … 4 5 6 … 12 (tidak memenuhi layar)
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) pages.push(i);
      else if (pages[pages.length - 1] !== "…") pages.push("…");
    }
    pages.forEach((p) => {
      if (p === "…") {
        const s = document.createElement("span");
        s.className = "page-ellipsis"; s.textContent = "…"; s.setAttribute("aria-hidden", "true");
        paginationEl.appendChild(s);
      } else mk(String(p), p, { active: p === currentPage, label: "Halaman " + p });
    });
    mk("Berikutnya ›", currentPage + 1, { disabled: currentPage === totalPages });
  }
  function update(animate) {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, currentPage), totalPages);
    const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const pageSet = new Set(pageItems);
    cards.forEach((card) => { card.style.display = pageSet.has(card) ? "" : "none"; });
    if (empty) empty.style.display = filtered.length === 0 ? "block" : "none";
    if (countEl) countEl.textContent = filtered.length + " game ditemukan";
    renderPagination(totalPages);
    if (animate) animateCards(pageItems);
  }
  function setFilter(filter) {
    chips.forEach((c) => {
      const on = c.getAttribute("data-filter") === filter;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", String(on));
    });
  }
  function applyFromUrl() {
    const p = new URLSearchParams(window.location.search);
    const cat = p.get("cat");
    setFilter(cat && chips.some((c) => c.getAttribute("data-filter") === cat) ? cat : "all");
    if (searchInput) searchInput.value = p.get("q") || "";
    currentPage = parseInt(p.get("page"), 10) || 1;
  }

  let searchTimer = 0;
  searchInput?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { currentPage = 1; update(true); syncUrl(); }, 160);
  });
  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("koleksi")?.scrollIntoView({ behavior: SMOOTH });
    }
  });
  chips.forEach((chip) => chip.addEventListener("click", () => {
    setFilter(chip.getAttribute("data-filter"));
    currentPage = 1;
    update(true);
    syncUrl();
  }));
  window.addEventListener("popstate", () => { applyFromUrl(); update(true); });
  applyFromUrl();
  update(false); // muat awal: reveal scroll yang bekerja, bukan pop
}

/* ---------- Carousel screenshot ---------- */
function initCarousel() {
  const track = document.querySelector(".ig-track");
  const dots = Array.from(document.querySelectorAll(".ig-dot"));
  if (!track || !dots.length) return;
  const mark = (index) => dots.forEach((d, i) => {
    d.classList.toggle("active", i === index);
    if (i === index) d.setAttribute("aria-current", "true");
    else d.removeAttribute("aria-current");
  });
  let ticking = false;
  track.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      mark(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)));
      ticking = false;
    });
  }, { passive: true });
  dots.forEach((dot, i) => dot.addEventListener("click", () =>
    track.scrollTo({ left: i * track.clientWidth, behavior: SMOOTH })));
  mark(0);
}

/* Carousel: geser otomatis hanya saat terlihat & tidak disentuh */
function initCarouselAuto() {
  const track = document.querySelector(".ig-track");
  if (!track || REDUCED || SAVE_DATA || track.children.length < 2) return;
  let paused = false, visible = false, resumeTimer = 0;
  const hold = () => { paused = true; clearTimeout(resumeTimer); };
  const release = (delay) => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => { paused = false; }, delay);
  };
  track.addEventListener("pointerdown", hold, { passive: true });
  track.addEventListener("wheel", () => { hold(); release(8000); }, { passive: true });
  ["pointerup", "pointercancel"].forEach((ev) =>
    track.addEventListener(ev, () => release(8000), { passive: true }));
  track.addEventListener("mouseenter", hold);
  track.addEventListener("mouseleave", () => release(2500));
  track.addEventListener("focusin", hold);
  track.addEventListener("focusout", () => release(2500));
  if ("IntersectionObserver" in window)
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; },
      { threshold: 0.35 }).observe(track);
  else visible = true;
  setInterval(() => {
    if (paused || !visible || document.hidden) return;
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const next = (i + 1) % track.children.length;
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
  }, 6500);
}

/* ---------- Lightbox ---------- */
function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  if (!lightbox || !img) return;
  let rotation = 0, opener = null, prevOverflow = "";
  const apply = () => {
    img.style.transform = "rotate(" + rotation + "deg)";
    const r = ((rotation % 360) + 360) % 360;
    img.classList.toggle("rot-90", r === 90);
    img.classList.toggle("rot-270", r === 270);
  };
  const open = (src, btn) => {
    rotation = 0;
    opener = btn || null;
    img.classList.remove("loaded");
    img.src = src;
    if (img.complete && img.naturalWidth) img.classList.add("loaded");
    apply();
    prevOverflow = document.body.style.overflow;
    lightbox.classList.add("open");
    document.body.style.overflow = "hidden";
    document.getElementById("lightbox-close")?.focus();
  };
  const close = () => {
    lightbox.classList.remove("open");
    document.body.style.overflow = prevOverflow;
    img.removeAttribute("src");
    img.classList.remove("loaded");
    opener?.focus();
  };
  img.addEventListener("load", () => img.classList.add("loaded"));
  document.querySelectorAll(".preview-btn").forEach((btn) =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      open(btn.getAttribute("data-preview-src"), btn);
    }));
  document.getElementById("lightbox-close")?.addEventListener("click", close);
  document.getElementById("lightbox-rotate-left")?.addEventListener("click", () => { rotation -= 90; apply(); });
  document.getElementById("lightbox-rotate-right")?.addEventListener("click", () => { rotation += 90; apply(); });
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) close(); });
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") { rotation -= 90; apply(); }
    if (e.key === "ArrowRight") { rotation += 90; apply(); }
    if (e.key === "Tab") { // fokus tetap di dalam lightbox
      const btns = Array.from(lightbox.querySelectorAll("button"));
      const first = btns[0], last = btns[btns.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

/* ---------- Tombol download ---------- */
function initDownloadButtons() {
  document.querySelectorAll(".btn-download").forEach((btn) => {
    const url = btn.getAttribute("data-url");
    if (!url) { btn.disabled = true; return; }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const w = window.open(url, "_blank", "noopener");
      if (!w) window.location.href = url; // popup diblokir: buka di tab ini
    });
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

/* ---------- Showcase hero: foto bergantian kiri-tengah-kanan ------
   3 kartu node tetap (tidak dibuat ulang = tidak glitch), posisinya
   berputar tiap 3,4 dtk: kanan -> tengah (besar + judul), tengah ->
   kiri, kiri meluncur ke kanan sambil ganti foto berikutnya yang
   sudah di-preload. Tombol ‹ › untuk geser manual. Berhenti saat
   disentuh/hover/fokus, tab disembunyikan, atau di luar layar.

   Thumbnail TIDAK BOLEH kosong (bug 19 Des 2026): 5 screenshot game
   ternyata 404. Dulu preload yang error tetap dipasang ke kartu, lalu
   fallback global menyembunyikan img itu display:none PERMANEN —
   slot yang pernah kena gambar rusak tidak tampil lagi walau src
   diganti gambar bagus, sampai ketiga slot kosong semua. Sekarang:
   data showcase sudah disaring Jekyll (file harus ada), DAN di sini
   gambar yang gagal dimuat dibuang dari rotasi lalu slotnya diisi
   kandidat berikutnya. Kartu tidak pernah dipasangi gambar rusak. */
function initHeroStack() {
  const dataEl = document.getElementById("hero-games-data");
  const wrap = document.getElementById("stack-wrap");
  const stage = document.getElementById("showcase-stage");
  if (!dataEl || !wrap || !stage) return;
  let games;
  try { games = JSON.parse(dataEl.textContent); } catch (e) { return; }
  games = games.filter((g) => g.screenshot && g.url);
  // acak urutan supaya tiap kunjungan beda, tanpa duplikat screenshot
  const seen = new Set();
  games = games.filter((g) => !seen.has(g.screenshot) && seen.add(g.screenshot));
  for (let i = games.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [games[i], games[j]] = [games[j], games[i]];
  }
  if (!games.length) { wrap.style.display = "none"; return; }
  const titleEl = document.getElementById("showcase-title");
  const captionEl = document.getElementById("showcase-caption");
  const fillEl = document.getElementById("showcase-progress-fill");
  let center = 0; // indeks games yang sedang di tengah
  const at = (i) => games[((i % games.length) + games.length) % games.length];
  let slots = []; // [kiri, tengah, kanan]

  const setCaption = () => {
    const g = at(center);
    if (titleEl) {
      titleEl.textContent = g.title;
      titleEl.classList.remove("tick");
      void titleEl.offsetWidth;
      titleEl.classList.add("tick");
    }
    if (captionEl) captionEl.href = g.url;
  };

  /* buang game bergambar rusak dari rotasi; center tetap menunjuk
     game tengah yang sama (atau penggantinya bila dia yang rusak) */
  const removeBroken = (g) => {
    const idx = games.indexOf(g);
    if (idx < 0) return;
    games.splice(idx, 1);
    if (idx < center) center--;
    if (center >= games.length) center = 0;
    if (center < 0) center = 0;
  };

  const applyToSlot = (slot, g) => {
    slot.game = g;
    slot.a.href = g.url;
    slot.a.setAttribute("aria-label", g.title);
    slot.title.textContent = g.title;
    slot.img.style.display = ""; // jangan warisi display:none lama
    slot.img.src = g.screenshot; // sudah preload: tanpa kedip
  };

  /* isi slot dengan kandidat di arah dir dari tengah (+1 kanan,
     -1 kiri, 0 tengah). Preload gagal = buang kandidat itu dan coba
     berikutnya, BUKAN pasang gambar rusak ke kartu. */
  const loadInto = (slot, dir, attempts) => {
    attempts = attempts || 0;
    if (!games.length) { wrap.style.display = "none"; return; }
    const g = at(center + dir);
    if (slot.game === g && slot.img.complete && slot.img.naturalWidth > 0) return;
    const pre = new Image();
    pre.decoding = "async";
    pre.onload = () => {
      const hadImg = slot.img.complete && slot.img.naturalWidth > 0;
      if (hadImg) slot.img.classList.add("swap-out");
      setTimeout(() => {
        applyToSlot(slot, g);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => slot.img.classList.remove("swap-out")));
      }, hadImg ? 380 : 0);
    };
    pre.onerror = () => {
      removeBroken(g);
      if (attempts < 24 && games.length) loadInto(slot, dir, attempts + 1);
    };
    pre.src = g.screenshot;
  };

  /* img kartu sendiri yang error (mis. gambar awal 404 / jaringan):
     buang game itu, isi ulang slot sesuai posisinya sekarang */
  const repairSlot = (slot) => {
    if (!slot.game || slot.repairing) return;
    slot.repairing = true;
    slot.a.classList.remove("img-ok");
    const role = slots.indexOf(slot); // 0 kiri, 1 tengah, 2 kanan
    removeBroken(slot.game);
    if (!games.length) { wrap.style.display = "none"; return; }
    if (role === 1) {
      loadInto(slot, 0);
      if (slots[2]) loadInto(slots[2], 1); // kanan lama = tengah baru
      setCaption();
    } else if (role === 0) loadInto(slot, -1);
    else if (role === 2) loadInto(slot, 1);
    else loadInto(slot, 0);
    setTimeout(() => { slot.repairing = false; }, 900);
  };

  const makeCard = (g, posCls) => {
    const a = document.createElement("a");
    a.href = g.url;
    a.className = "show-card " + posCls;
    a.setAttribute("aria-label", g.title);
    const img = document.createElement("img");
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.decoding = "async";
    img.loading = "eager";
    if (posCls === "pos-center") img.fetchPriority = "high";
    const notch = document.createElement("span");
    notch.className = "show-notch";
    const t = document.createElement("span");
    t.className = "show-title";
    t.textContent = g.title;
    const wm = document.createElement("span");
    wm.className = "watermark";
    wm.textContent = "Nabilla Kh";
    const slot = { a, img, title: t, game: g, repairing: false };
    // handler dipasang SEBELUM src supaya error 404 tidak terlewat
    img.addEventListener("load", () => a.classList.add("img-ok"));
    img.addEventListener("error", () => repairSlot(slot));
    img.src = g.screenshot;
    a.append(img, notch, t, wm);
    stage.appendChild(a);
    return slot;
  };
  slots = games.length >= 3
    ? [makeCard(at(-1), "pos-left"), makeCard(at(0), "pos-center"), makeCard(at(1), "pos-right")]
    : [makeCard(at(0), "pos-center")];
  if (games.length === 2) slots = [makeCard(at(1), "pos-left"), slots[0], makeCard(at(1), "pos-right")];

  setCaption();
  if (REDUCED || SAVE_DATA || games.length < 3) {
    if (fillEl) fillEl.parentElement.style.display = "none";
    return;
  }

  const preload = (g) => { const i = new Image(); i.decoding = "async"; i.src = g.screenshot; };
  preload(at(2)); preload(at(-2));

  let animating = false;
  const rotate = (dir) => {
    if (animating || games.length < 3) return;
    animating = true;
    center = ((center + dir) % games.length + games.length) % games.length;
    const [L, C, R] = slots;
    if (dir > 0) {           // berikutnya: kanan naik ke tengah
      C.a.className = "show-card pos-left" + (C.a.classList.contains("img-ok") ? " img-ok" : "");
      R.a.className = "show-card pos-center" + (R.a.classList.contains("img-ok") ? " img-ok" : "");
      L.a.className = "show-card pos-right" + (L.a.classList.contains("img-ok") ? " img-ok" : "");
      slots = [C, R, L];
      loadInto(L, 1);
      preload(at(center + 2));
    } else {                 // sebelumnya: kiri naik ke tengah
      C.a.className = "show-card pos-right" + (C.a.classList.contains("img-ok") ? " img-ok" : "");
      L.a.className = "show-card pos-center" + (L.a.classList.contains("img-ok") ? " img-ok" : "");
      R.a.className = "show-card pos-left" + (R.a.classList.contains("img-ok") ? " img-ok" : "");
      slots = [R, L, C];
      loadInto(R, -1);
      preload(at(center - 2));
    }
    setCaption();
    setTimeout(() => { animating = false; }, 880);
  };

  /* timer giliran + bilah progres, bisa dijeda tanpa kehilangan sisa */
  const INTERVAL = 3400;
  let timer = 0, startedAt = 0, remaining = INTERVAL;
  let visible = true, held = false;
  const restartBar = () => {
    if (!fillEl) return;
    fillEl.classList.remove("run");
    void fillEl.offsetWidth;
    fillEl.style.animationDuration = remaining + "ms";
    fillEl.classList.add("run");
  };
  const schedule = () => {
    clearTimeout(timer);
    if (held || !visible || document.hidden) return;
    startedAt = Date.now();
    restartBar();
    timer = setTimeout(() => { remaining = INTERVAL; rotate(1); schedule(); }, remaining);
  };
  const pause = () => {
    if (timer) remaining = Math.max(400, remaining - (Date.now() - startedAt));
    clearTimeout(timer); timer = 0;
    wrap.classList.add("held");
  };
  const resume = () => { wrap.classList.remove("held"); schedule(); };
  const hold = () => { held = true; pause(); };
  let resumeTimer = 0;
  const release = () => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => { held = false; resume(); }, 4000);
  };
  wrap.addEventListener("pointerdown", hold, { passive: true });
  wrap.addEventListener("pointerup", release, { passive: true });
  wrap.addEventListener("mouseenter", hold);
  wrap.addEventListener("mouseleave", release);
  wrap.addEventListener("focusin", hold);
  wrap.addEventListener("focusout", release);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? pause() : (!held && resume()));
  if ("IntersectionObserver" in window)
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (!visible) pause(); else if (!held) resume();
    }, { threshold: 0.15 }).observe(wrap);

  const manual = (dir) => {
    remaining = INTERVAL;
    rotate(dir);
    if (!held) schedule();
  };
  document.getElementById("showcase-next")?.addEventListener("click", () => manual(1));
  document.getElementById("showcase-prev")?.addEventListener("click", () => manual(-1));
  // geser jari di panggung = ganti foto (klik biasa tetap buka game)
  let touchX = null;
  stage.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 42) manual(dx < 0 ? 1 : -1);
  }, { passive: true });

  // mulai berganti setelah splash selesai supaya putaran pertama terlihat
  setTimeout(schedule, 2100);
}

/* ---------- Screenshot fade-in setelah BENAR-BENAR termuat ----------
   Dulu ada timeout 4 dtk yang memaksa fade sebelum gambar lazy termuat,
   hasilnya gambar muncul mendadak (glitch). Sekarang murni event load. */
function initImageLoaded() {
  document.querySelectorAll(".screen img,.ig-slide img").forEach((img) => {
    const box = img.closest(".screen,.ig-slide");
    const done = () => box?.classList.add("img-loaded");
    const broken = () => { done(); img.style.display = "none"; box?.classList.add("img-broken"); };
    if (img.complete) {
      done();
      if (!img.naturalWidth && img.src) broken();
    } else {
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", broken, { once: true });
    }
  });
}
function initImageFallback() {
  document.querySelectorAll("img:not(#lightbox-img)").forEach((img) => {
    const hide = () => {
      // showcase + stack lama memperbaiki gambarnya sendiri: jangan
      // disembunyikan permanen di sini (itu biang thumbnail kosong)
      if (img.closest(".stack-phone,.show-card")) return;
      img.style.display = "none";
      img.closest(".screen,.ig-slide")?.classList.add("img-broken");
    };
    if (img.complete && !img.naturalWidth && img.src) hide();
    img.addEventListener("error", hide);
  });
}
function initImageProtection() {
  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest("img,.protect-layer,.screen,.ig-slide,.stack-phone"))
      e.preventDefault();
  });
  document.addEventListener("dragstart", (e) => {
    if (e.target.tagName === "IMG") e.preventDefault();
  });
}

/* ---------- Reveal saat scroll: stagger per gelombang yang masuk ----------
   Dulu delay dari indeks global (i%4) + safety 3,5 dtk menandai SEMUA
   elemen "in" sehingga kartu di bawah tidak pernah beranimasi. */
function initReveal() {
  const els = document.querySelectorAll(
    ".section-head, .game-card, .stat, .desc-box, .detail-gallery, .detail-info, .chip-filter"
  );
  if (!els.length || REDUCED || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries
      .filter((e) => e.isIntersecting)
      .sort((a, b) => {
        const ra = a.boundingClientRect, rb = b.boundingClientRect;
        return ra.top - rb.top || ra.left - rb.left;
      })
      .forEach((e, n) => {
        const el = e.target;
        el.style.transitionDelay = Math.min(n, 5) * 55 + "ms";
        el.classList.add("in");
        io.unobserve(el);
        setTimeout(() => { el.style.transitionDelay = ""; }, 1050);
      });
  }, { threshold: 0.06, rootMargin: "0px 0px -12px 0px" });
  els.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
}

/* Bilah progres scroll + bayangan header + tombol ke atas.
   Tinggi dokumen di-cache (dulu dibaca tiap frame scroll = jank). */
function initScrollFx() {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  const top = document.createElement("button");
  top.type = "button";
  top.className = "to-top";
  top.textContent = "↑";
  top.setAttribute("aria-label", "Kembali ke atas");
  top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: SMOOTH }));
  document.body.appendChild(top);
  const header = document.querySelector(".site-header");
  let max = 0;
  const measure = () => { max = document.documentElement.scrollHeight - innerHeight; };
  measure();
  window.addEventListener("load", measure);
  window.addEventListener("resize", measure, { passive: true });
  if ("ResizeObserver" in window) {
    let mt = 0;
    new ResizeObserver(() => { clearTimeout(mt); mt = setTimeout(measure, 200); })
      .observe(document.body);
  }
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0) + ")";
      header?.classList.toggle("scrolled", scrollY > 24);
      top.classList.toggle("show", scrollY > 600);
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* Ripple sentuh/klik */
function initRipple() {
  if (REDUCED) return;
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".btn,.chip-btn,.page-btn,.back-link,.desc-toggle");
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    const d = Math.max(r.width, r.height);
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = d + "px";
    s.style.left = e.clientX - r.left - d / 2 + "px";
    s.style.top = e.clientY - r.top - d / 2 + "px";
    el.appendChild(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
    setTimeout(() => s.remove(), 700);
  }, { passive: true });
}

/* Angka statistik hitung naik saat terlihat */
function initCountUp() {
  const els = document.querySelectorAll(".stat strong");
  if (!els.length || REDUCED) return;
  const run = (el) => {
    const m = el.textContent.trim().match(/^(\d+)(.*)$/);
    if (!m) return;
    const target = +m[1], suffix = m[2] || "";
    if (!target) return;
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target + suffix;
    };
    requestAnimationFrame(step);
  };
  if (!("IntersectionObserver" in window)) { els.forEach(run); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
  }), { threshold: 0.4 });
  els.forEach((el) => io.observe(el));
}

/* Tilt kartu mengikuti mouse dengan lerp (halus, tidak jitter).
   Dulu transform dipasang 1:1 dari pointermove + tanpa perspective,
   terasa kaku; sekarang dihaluskan per frame dan ada perspective. */
function initTilt() {
  if (REDUCED || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  document.querySelectorAll(".game-card").forEach((card) => {
    let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, inside = false;
    const loop = () => {
      cx += (tx - cx) * 0.16;
      cy += (ty - cy) * 0.16;
      card.style.transform =
        `translate3d(0,-5px,0) rotateX(${(-cy * 4).toFixed(2)}deg) rotateY(${(cx * 4).toFixed(2)}deg)`;
      if (inside || Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001)
        raf = requestAnimationFrame(loop);
      else { raf = 0; card.classList.remove("tilting"); card.style.transform = ""; }
    };
    card.addEventListener("pointerenter", () => {
      inside = true;
      card.classList.add("tilting");
      if (!raf) raf = requestAnimationFrame(loop);
    });
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
    });
    card.addEventListener("pointerleave", () => { inside = false; tx = 0; ty = 0; });
  });
}
