// KH — main.js (tema pink neo-brutalis)
// Perbaikan: deskripsi panjang diformat per paragraf + buka-tutup,
// splash tidak macet saat tombol Back (bfcache), menu aria-expanded,
// jumlah hasil pencarian ikut berubah, gambar 404 disembunyikan rapi.
document.addEventListener("DOMContentLoaded", () => {
  initSplash();
  initMobileMenu();
  initDescription();
  initCatalog();
  initCarousel();
  initLightbox();
  initDownloadButtons();
  initHeroStack();
  initImageFallback();
  initImageProtection();
});

/* ---------- Splash ---------- */
function initSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  const hide = () => splash.classList.add("splash-hide");
  if (document.readyState === "complete") setTimeout(hide, 350);
  else window.addEventListener("load", () => setTimeout(hide, 350), { once: true });
  setTimeout(hide, 2200); // jaga-jaga aset lambat
  // Bug lama: balik via tombol Back (bfcache) splash muncul lagi dan tidak
  // pernah hilang. Sekarang selalu disembunyikan saat halaman tampil lagi.
  window.addEventListener("pageshow", hide);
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
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
}

/* ---------- Deskripsi: format rapi + buka-tutup ----------
   Teks mentah dari front-matter dipecah per paragraf (baris kosong),
   baris garis ━━━/--- jadi <hr>, hash SHA256 panjang jadi <code>
   yang bisa patah baris. Semua lewat textContent (aman dari HTML). */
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
        code.addEventListener("click", () => {
          if (navigator.clipboard) navigator.clipboard.writeText(hash[2]).catch(() => {});
          code.textContent = "✓ Tersalin!";
          setTimeout(() => { code.textContent = hash[2]; }, 1400);
        });
        p.appendChild(code);
      } else {
        p.appendChild(document.createTextNode(line));
      }
      if (i < lines.length - 1) p.appendChild(document.createElement("br"));
    });
    if (p.textContent.trim()) body.appendChild(p);
  });

  // Hanya lipat kalau memang panjang; deskripsi pendek tampil penuh.
  const COLLAPSED = 340;
  if (body.scrollHeight <= COLLAPSED + 60) return;
  box.classList.add("desc-collapsed");
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    const open = box.classList.toggle("desc-collapsed") === false;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Tutup deskripsi ▴" : "Baca selengkapnya ▾";
    if (!open) box.scrollIntoView({ behavior: "smooth", block: "start" });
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

  function getFiltered() {
    const q = (searchInput?.value || "").trim().toLowerCase();
    const active = chips.find((c) => c.classList.contains("active"));
    const filter = active ? active.getAttribute("data-filter") : "all";
    return cards.filter((card) => {
      const cats = (card.getAttribute("data-category") || "").split(",").map((s) => s.trim()).filter(Boolean);
      const matchCat = filter === "all" || cats.includes(filter);
      const hay = (card.getAttribute("data-search") || "").toLowerCase();
      return matchCat && (!q || hay.includes(q));
    });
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
      b.addEventListener("click", () => {
        currentPage = page;
        update();
        document.getElementById("kategori")?.scrollIntoView({ behavior: "smooth" });
      });
      paginationEl.appendChild(b);
    };
    mk("‹ Sebelumnya", currentPage - 1, { disabled: currentPage === 1 });
    for (let i = 1; i <= totalPages; i++) mk(String(i), i, { active: i === currentPage });
    mk("Berikutnya ›", currentPage + 1, { disabled: currentPage === totalPages });
  }

  function update() {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    currentPage = Math.min(currentPage, totalPages);
    const pageItems = new Set(filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE));
    cards.forEach((card) => { card.style.display = pageItems.has(card) ? "" : "none"; });
    if (empty) empty.style.display = filtered.length === 0 ? "block" : "none";
    if (countEl) countEl.textContent = filtered.length + " game ditemukan";
    renderPagination(totalPages);
  }

  searchInput?.addEventListener("input", () => {
    if (searchInput.value.trim()) {
      chips.forEach((c) => c.classList.toggle("active", c.getAttribute("data-filter") === "all"));
    }
    currentPage = 1;
    update();
  });
  chips.forEach((chip) => chip.addEventListener("click", () => {
    chips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    if (searchInput) searchInput.value = "";
    currentPage = 1;
    update();
  }));

  const catParam = new URLSearchParams(window.location.search).get("cat");
  if (catParam && catParam !== "all") {
    const target = chips.find((c) => c.getAttribute("data-filter") === catParam);
    if (target) {
      chips.forEach((c) => c.classList.remove("active"));
      target.classList.add("active");
    }
  }
  update();
}

/* ---------- Carousel screenshot ---------- */
function initCarousel() {
  const track = document.querySelector(".ig-track");
  const dots = Array.from(document.querySelectorAll(".ig-dot"));
  if (!track || !dots.length) return;
  let ticking = false;
  track.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const index = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      dots.forEach((d, i) => d.classList.toggle("active", i === index));
      ticking = false;
    });
  }, { passive: true });
  dots.forEach((dot, i) => dot.addEventListener("click", () =>
    track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" })));
}

/* ---------- Lightbox ---------- */
function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  if (!lightbox || !img) return;
  let rotation = 0;
  const apply = () => {
    img.style.transform = "rotate(" + rotation + "deg)";
    const r = ((rotation % 360) + 360) % 360;
    img.classList.toggle("rot-90", r === 90);
    img.classList.toggle("rot-270", r === 270);
  };
  const open = (src) => {
    rotation = 0;
    img.src = src;
    apply();
    lightbox.classList.add("open");
    document.body.style.overflow = "hidden";
  };
  const close = () => {
    lightbox.classList.remove("open");
    document.body.style.overflow = "";
    img.removeAttribute("src");
  };
  document.querySelectorAll(".preview-btn").forEach((btn) =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      open(btn.getAttribute("data-preview-src"));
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
  });
}

/* ---------- Tombol download (bukan <a>, anti copy-link) ---------- */
function initDownloadButtons() {
  document.querySelectorAll(".btn-download").forEach((btn) => {
    const url = btn.getAttribute("data-url");
    if (!url) { btn.disabled = true; return; }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      window.open(url, "_blank", "noopener");
    });
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

/* ---------- Hero stack screenshot acak ---------- */
function initHeroStack() {
  const dataEl = document.getElementById("hero-games-data");
  const wrap = document.getElementById("stack-wrap");
  if (!dataEl || !wrap) return;
  let games;
  try { games = JSON.parse(dataEl.textContent); } catch (e) { return; }
  games = games.filter((g) => g.screenshot && g.url);
  if (!games.length) return;
  const pos = ["stack-phone phone-a", "stack-phone phone-b", "stack-phone phone-c"];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function render() {
    const pool = [...games];
    const picks = [];
    while (picks.length < Math.min(3, games.length) && pool.length) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    wrap.innerHTML = "";
    picks.forEach((g, i) => {
      const a = document.createElement("a");
      a.href = g.url;
      a.className = pos[i] || "stack-phone";
      a.setAttribute("aria-label", g.title);
      const img = document.createElement("img");
      img.src = g.screenshot;
      img.alt = g.title;
      img.loading = "lazy";
      img.addEventListener("error", () => { a.style.display = "none"; });
      const wm = document.createElement("span");
      wm.className = "watermark";
      wm.textContent = "Nabilla Kh";
      a.append(img, wm);
      wrap.appendChild(a);
    });
  }
  render();
  if (!reduce) setInterval(render, 4500);
}

/* ---------- Gambar gagal dimuat ---------- */
function initImageFallback() {
  document.querySelectorAll("img").forEach((img) => {
    const fail = () => { img.style.display = "none"; };
    img.addEventListener("error", fail);
    if (img.complete && img.naturalWidth === 0 && img.src) fail();
  });
}
function initImageProtection() {
  document.addEventListener("contextmenu", (e) => { if (e.target.tagName === "IMG") e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (e.target.tagName === "IMG") e.preventDefault(); });
}
