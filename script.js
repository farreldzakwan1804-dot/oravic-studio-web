(function () {
  "use strict";

  const root = document.documentElement;
  const intro = document.getElementById("intro");
  const introText = document.getElementById("introText");
  const scrollHint = document.getElementById("scrollHint");
  const main = document.getElementById("main");

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Kunci scroll selama intro berlangsung
  root.classList.add("intro-lock");

  function resetIntroText() {
    introText.classList.remove("in", "out", "spread", "is-brand");
    void introText.offsetWidth; // reflow agar animasi bisa diulang
  }

  // Tahap 1: "Welcome to" muncul & hilang dengan halus
  async function playWelcome() {
    resetIntroText();
    introText.textContent = "Welcome to";
    introText.classList.add("in");
    await wait(1500 + 700);
    introText.classList.remove("in");
    void introText.offsetWidth;
    introText.classList.add("out");
    await wait(1000);
  }

  // Tahap 2: "DAZOREC" oren muncul halus
  async function playBrand() {
    resetIntroText();
    introText.textContent = "DAZOREC";
    introText.classList.add("is-brand", "in");
    await wait(1600 + 600);
  }

  // Tahap 3: oren menyebar ke seluruh layar, lalu muncul "Scroll"
  async function playSpread() {
    introText.classList.add("spread");
    intro.classList.add("is-filling");
    await wait(1300);
    scrollHint.classList.add("show");
  }

  let entered = false;
  let introReady = false;

  function enterSite() {
    if (entered || !introReady) return;
    entered = true;
    detachIntroListeners();

    // Tampilkan konten utama di belakang intro, lalu intro memudar dengan gradasi
    // (oren -> background halaman utama) lewat mask pada CSS (.intro.leave)
    main.classList.remove("hidden");
    root.scrollTop = 0;
    document.body.scrollTop = 0;
    intro.classList.add("leave");

    // Elemen yang sudah terlihat di layar pertama mulai muncul bergantian
    Reveal.start(250);

    // Scroll dibuka lebih awal supaya terasa responsif
    setTimeout(() => root.classList.remove("intro-lock"), 400);
    // Intro disembunyikan total setelah gradasi selesai (1.7s)
    setTimeout(() => intro.classList.add("hidden"), 1800);
  }

  // Pemicu masuk: scroll ke bawah, swipe ke atas, tombol panah/spasi, atau klik petunjuk
  let touchStartY = null;
  const onIntroWheel = (e) => { if (e.deltaY > 6) enterSite(); };
  const onIntroTouchStart = (e) => { touchStartY = e.touches[0].clientY; };
  const onIntroTouchMove = (e) => {
    if (touchStartY === null) return;
    if (touchStartY - e.touches[0].clientY > 24) enterSite();
  };
  const onIntroKey = (e) => {
    if (["ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) {
      e.preventDefault();
      enterSite();
    }
  };

  function attachIntroListeners() {
    window.addEventListener("wheel", onIntroWheel, { passive: true });
    window.addEventListener("touchstart", onIntroTouchStart, { passive: true });
    window.addEventListener("touchmove", onIntroTouchMove, { passive: true });
    window.addEventListener("keydown", onIntroKey);
    scrollHint.addEventListener("click", enterSite);
  }
  function detachIntroListeners() {
    window.removeEventListener("wheel", onIntroWheel);
    window.removeEventListener("touchstart", onIntroTouchStart);
    window.removeEventListener("touchmove", onIntroTouchMove);
    window.removeEventListener("keydown", onIntroKey);
    scrollHint.removeEventListener("click", enterSite);
  }

  async function runIntro() {
    attachIntroListeners();
    await playWelcome();
    await playBrand();
    await playSpread();
    introReady = true;
  }

  runIntro();

  // ---------- Scroll Animation (Animation on Scroll) ----------
  // Semua elemen utama diberi kelas .reveal. Saat elemen masuk ke layar (IntersectionObserver),
  // kelas .is-visible ditambahkan dan animasi CSS dijalankan. Elemen yang muncul bersamaan
  // diberi jeda bertahap (--d) sehingga tampil bergantian satu per satu.
  const Reveal = (function () {
    // [selector, efek]  efek: up | down | left | right | zoom | fade
    // Bisa dioverride per elemen lewat atribut HTML: data-reveal="left"
    const TARGETS = [
      // Header
      [".brand .mark_sub", "left"],
      [".brand .btn-chat-admin", "right"],

      // Kartu
      [".card", "up"],
      [".card > .card-title", "left"],

      // Tentang Kami
      [".about-lead", "up"],
      [".about-meta", "up"],
      [".about-poster-box", "zoom"],
      [".about-highlights-list li", "right"],

      // Layanan Kami
      [".svc-btn", "left"],
      [".about-meta1", "up"],
      [".about-meta2", "up"],
      [".dz-flow", "up"],
      [".services-banner-card", "zoom"],

      // Karya Kami
      [".works-header", "up"],
      [".works-carousel", "zoom"],

      // Footer
      [".foot", "fade"],
    ];

    const STEP = 90;          // jeda antar elemen (ms)
    const MAX_SPREAD = 900;   // total jeda maksimum dalam satu gelombang (ms)

    // Elemen di paling ujung halaman: tidak bisa memakai rootMargin negatif karena
    // saat scroll mentok posisinya tetap berada di zona margin itu
    const EDGE = [".foot"];

    const els = [];
    const edgeEls = [];
    let io = null;
    let ioEdge = null;
    let baseDelay = 0;
    let first = true;

    function tag() {
      const seen = new Set();
      TARGETS.forEach(([sel, fx]) => {
        document.querySelectorAll(sel).forEach((el) => {
          if (seen.has(el)) return;
          seen.add(el);
          if (!el.dataset.reveal) el.dataset.reveal = fx;
          el.classList.add("reveal");
          el.addEventListener("animationend", (ev) => {
            if (ev.target === el && ev.animationName === "revealIn") el.classList.add("reveal-done");
          });
          (EDGE.some((q) => el.matches(q)) ? edgeEls : els).push(el);
        });
      });
    }

    function onIntersect(entries, observer) {
      const batch = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => {
          const ra = a.boundingClientRect, rb = b.boundingClientRect;
          return Math.round(ra.top) - Math.round(rb.top) || ra.left - rb.left;
        });
      if (!batch.length) return;

      const n = batch.length;
      const step = n > 1 ? Math.min(STEP, MAX_SPREAD / (n - 1)) : 0;
      const offset = first ? baseDelay : 0;
      first = false;

      batch.forEach((e, i) => {
        e.target.style.setProperty("--d", Math.round(offset + i * step) + "ms");
        e.target.classList.add("is-visible");
        observer.unobserve(e.target);
      });
    }

    function start(delay) {
      baseDelay = delay || 0;
      if (!io) return;
      els.forEach((el) => io.observe(el));
      edgeEls.forEach((el) => ioEdge.observe(el));
    }

    // Persiapan: sembunyikan elemen sejak awal (main masih display:none, jadi tidak ada kedip)
    if (!reducedMotion) {
      tag();
      if ("IntersectionObserver" in window) {
        io = new IntersectionObserver(onIntersect, {
          threshold: 0,
          rootMargin: "0px 0px -8% 0px", // muncul sedikit sebelum menyentuh dasar layar
        });
        ioEdge = new IntersectionObserver(onIntersect, { threshold: 0 });
      } else {
        // Browser lama: tampilkan semua tanpa animasi
        els.concat(edgeEls).forEach((el) => el.classList.add("is-visible", "reveal-done"));
      }
    }

    return { start };
  })();

  // ---------- Keyboard arrow scroll ----------
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      window.scrollBy({ top: 90, behavior: "smooth" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      window.scrollBy({ top: -90, behavior: "smooth" });
    } 
  });

  // ---------- Modals Handling ----------
  const logoModal = document.getElementById("logoModal");
  const mascotModal = document.getElementById("mascotModal");
  const posterModal = document.getElementById("posterModal");
  const bannerModal = document.getElementById("bannerModal");
  const merchandiseModal = document.getElementById("merchandiseModal");

  const logoModalContent = document.getElementById("logoModalContent");
  const mascotModalContent = document.getElementById("mascotModalContent");
  const posterModalContent = document.getElementById("posterModalContent");
  const bannerModalContent = document.getElementById("bannerModalContent");
  const merchandiseModalContent = document.getElementById("merchandiseModalContent");

  const modalLogoClose = document.getElementById("modalLogoClose");
  const modalMascotClose = document.getElementById("modalMascotClose");
  const modalPosterClose = document.getElementById("modalPosterClose");
  const modalBannerClose = document.getElementById("modalBannerClose");
  const modalMerchandiseClose = document.getElementById("modalMerchandiseClose");

  const webBtn = document.getElementById("webBtn");
  const toast = document.getElementById("toast");

  function openModal(modal) {
    if (modal) {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      const content = modal.querySelector(".modal");
      if (content) content.focus();
    }
  }

  function closeModal(modal) {
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  }

  document.querySelectorAll(".svc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = btn.dataset.service;
      if (s === "logo") openModal(logoModal);
      else if (s === "mascot") openModal(mascotModal);
      else if (s === "poster") openModal(posterModal);
      else if (s === "banner") openModal(bannerModal);
      else if (s === "merchandise") openModal(merchandiseModal);
      else showToast("Layanan ini akan segera tersedia.");
    });
  });

  // Close buttons & backdrop clicks
  if (modalLogoClose) modalLogoClose.addEventListener("click", () => closeModal(logoModal));
  if (logoModal) logoModal.addEventListener("click", (e) => { if (e.target === logoModal) closeModal(logoModal); });

  if (modalMascotClose) modalMascotClose.addEventListener("click", () => closeModal(mascotModal));
  if (mascotModal) mascotModal.addEventListener("click", (e) => { if (e.target === mascotModal) closeModal(mascotModal); });

  if (modalPosterClose) modalPosterClose.addEventListener("click", () => closeModal(posterModal));
  if (posterModal) posterModal.addEventListener("click", (e) => { if (e.target === posterModal) closeModal(posterModal); });

  if (modalBannerClose) modalBannerClose.addEventListener("click", () => closeModal(bannerModal));
  if (bannerModal) bannerModal.addEventListener("click", (e) => { if (e.target === bannerModal) closeModal(bannerModal); });

  if (modalMerchandiseClose) modalMerchandiseClose.addEventListener("click", () => closeModal(merchandiseModal));
  if (merchandiseModal) merchandiseModal.addEventListener("click", (e) => { if (e.target === merchandiseModal) closeModal(merchandiseModal); });

  // Keyboard navigation inside modals
  [logoModalContent, mascotModalContent, posterModalContent, bannerModalContent, merchandiseModalContent].forEach((mc) => {
    if (mc) {
      mc.addEventListener("keydown", function(e) {
        const scrollStep = 60;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          mc.scrollBy({ top: scrollStep, behavior: 'smooth' });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          mc.scrollBy({ top: -scrollStep, behavior: 'smooth' });
        }
      });
    }
  });

  // Logo package description handler
  const logoPackageRadios = document.querySelectorAll('input[name="logoPackage"]');
  const logoPackageDesc = document.getElementById('logoPackageDesc');

  const packageDetailsMap = {
    "Starter": "Revisi maksimal 2 kali, 1 konsep awal, file resolusi tinggi (PNG).",
    "Pro": "Revisi maksimal 5 kali, 3 pilihan konsep awal, file resolusi tinggi (PNG, SVG), variasi logo (primary & secondary).",
    "Enterprise": "Revisi tanpa batas selama 30 hari, pilihan konsep awal tanpa batas, file resolusi tinggi (SVG, EPS, AI, PNG, PDF), akses antrean prioritas, variasi logo lengkap, dan brand mini-guide."
  };

  logoPackageRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (logoPackageDesc && packageDetailsMap[radio.value]) {
        logoPackageDesc.textContent = packageDetailsMap[radio.value];
      }
    });
  });

  const phoneNumber = "6285725049462";

  // 1. Submit Formulir Logo
  const orderLogoForm = document.getElementById('orderLogoForm');
  if (orderLogoForm) {
    orderLogoForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const pkg = document.querySelector('input[name="logoPackage"]:checked');
      const pkgName = pkg ? pkg.value : '-';
      const isAnim = document.getElementById('logoAnimCheckbox').checked ? "Ya" : "Tidak";
      const desc = document.getElementById('logoDesc').value.trim();
      const ref = document.getElementById('logoRef').value.trim() || '-';

      const msg = `Halo Dazorec Studio, saya ingin memesan Desain & Animasi Logo dengan detail berikut:

*--- DATA PESANAN LOGO ---*
- *Paket:* ${pkgName}
- *Tambah Animasi:* ${isAnim}
- *Deskripsi Proyek:* ${desc}
- *Referensi Link:* ${ref}

Mohon informasi selanjutnya. Terima kasih!`;

      window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  // 2. Submit Formulir Maskot
  const orderMascotForm = document.getElementById('orderMascotForm');
  if (orderMascotForm) {
    orderMascotForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const isAnim = document.getElementById('mascotAnimCheckbox').checked ? "Ya" : "Tidak";
      const desc = document.getElementById('mascotDesc').value.trim();
      const ref = document.getElementById('mascotRef').value.trim() || '-';

      const msg = `Halo Dazorec Studio, saya ingin memesan Desain & Animasi Maskot dengan detail berikut:

*--- DATA PESANAN MASKOT ---*
- *Tambah Animasi:* ${isAnim}
- *Deskripsi Proyek:* ${desc}
- *Referensi Link:* ${ref}

Mohon informasi selanjutnya. Terima kasih!`;

      window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  // 3. Submit Formulir Poster
  const orderPosterForm = document.getElementById('orderPosterForm');
  if (orderPosterForm) {
    orderPosterForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const isAnim = document.getElementById('posterAnimCheckbox').checked ? "Ya" : "Tidak";
      const desc = document.getElementById('posterDesc').value.trim();
      const ref = document.getElementById('posterRef').value.trim() || '-';

      const msg = `Halo Dazorec Studio, saya ingin memesan Desain & Animasi Poster dengan detail berikut:

*--- DATA PESANAN POSTER ---*
- *Tambah Animasi:* ${isAnim}
- *Deskripsi Proyek:* ${desc}
- *Referensi Link:* ${ref}

Mohon informasi selanjutnya. Terima kasih!`;

      window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  // 4. Submit Formulir Banner
  const orderBannerForm = document.getElementById('orderBannerForm');
  if (orderBannerForm) {
    orderBannerForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const desc = document.getElementById('bannerDesc').value.trim();
      const ref = document.getElementById('bannerRef').value.trim() || '-';

      const msg = `Halo Dazorec Studio, saya ingin memesan Desain Banner dengan detail berikut:

*--- DATA PESANAN BANNER ---*
- *Deskripsi Proyek:* ${desc}
- *Referensi Link:* ${ref}

Mohon informasi selanjutnya. Terima kasih!`;

      window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  // 5. Submit Formulir Merchandise
  const orderMerchandiseForm = document.getElementById('orderMerchandiseForm');
  if (orderMerchandiseForm) {
    orderMerchandiseForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const desc = document.getElementById('merchandiseDesc').value.trim();
      const ref = document.getElementById('merchandiseRef').value.trim() || '-';

      const msg = `Halo Dazorec Studio, saya ingin memesan Desain Merchandise dengan detail berikut:

*--- DATA PESANAN MERCHANDISE ---*
- *Deskripsi Proyek:* ${desc}
- *Referensi Link:* ${ref}

Mohon informasi selanjutnya. Terima kasih!`;

      window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  function showToast(message) {
    if (toast) {
      toast.textContent = message;
      toast.classList.add("show");
      setTimeout(() => {
        toast.classList.remove("show");
      }, 1000);
    }
  }

  if (webBtn) {
    webBtn.addEventListener("click", () => {
      showToast("Layanan ini akan segera tersedia");
    });
  }

  // === CAROUSEL WORKS ===
  const carousel = document.getElementById("worksCarousel");
  const prevBtn = document.getElementById("prevWork");
  const nextBtn = document.getElementById("nextWork");
  const counterEl = document.getElementById("worksCounter");

  if (carousel && prevBtn && nextBtn) {
    const cardsArr = Array.from(carousel.querySelectorAll(".work-item"));
    const total = cardsArr.length;
    if (total > 0) {
      let activeIndex = 0;
      let hideTimer = null;

      function showCounterBriefly() {
        if (!counterEl) return;
        counterEl.textContent = `${activeIndex + 1}/${total}`;
        counterEl.classList.add("is-visible");
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          counterEl.classList.remove("is-visible");
        }, 1000);
      }

      function updateCarousel() {
        const prevIndex = (activeIndex - 1 + total) % total;
        const nextIndex = (activeIndex + 1) % total;

        cardsArr.forEach((card, index) => {
          card.classList.remove("pos-center", "pos-left", "pos-right", "pos-hidden");
          if (index === activeIndex) {
            card.classList.add("pos-center");
          } else if (index === prevIndex) {
            card.classList.add("pos-left");
          } else if (index === nextIndex) {
            card.classList.add("pos-right");
          } else {
            card.classList.add("pos-hidden");
          }
        });
      }

      nextBtn.addEventListener("click", () => {
        activeIndex = (activeIndex + 1) % total;
        updateCarousel();
        showCounterBriefly();
      });

      prevBtn.addEventListener("click", () => {
        activeIndex = (activeIndex - 1 + total) % total;
        updateCarousel();
        showCounterBriefly();
      });

      cardsArr.forEach((card, index) => {
        card.addEventListener("click", () => {
          if (card.classList.contains("pos-left") || card.classList.contains("pos-right")) {
            activeIndex = index;
            updateCarousel();
            showCounterBriefly();
          }
        });
      });

      updateCarousel();
    }
  }

  // === PROTEKSI GAMBAR & CANVAS ===
  document.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && ["s", "u"].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });

  async function renderProtectedCanvases() {
    const canvases = document.querySelectorAll(".work-canvas[data-work-src]");
    for (const canvas of canvases) {
      const src = canvas.getAttribute("data-work-src");
      if (!src) continue;
      try {
        const response = await fetch(src, { cache: "no-store" });
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        const size = 600;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const scale = Math.max(size / bitmap.width, size / bitmap.height);
        const drawW = bitmap.width * scale;
        const drawH = bitmap.height * scale;
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(bitmap, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
        bitmap.close();
        canvas.removeAttribute("data-work-src");
      } catch (err) {
        const img = new Image();
        img.onload = () => {
          const size = 600;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const scale = Math.max(size / img.width, size / img.height);
          ctx.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);
        };
        img.src = src;
        canvas.removeAttribute("data-work-src");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderProtectedCanvases();
  });

  function updatePosisiLayanan() {
    const el = document.getElementById("posisi-layanan");
    if (!el) return;
    el.textContent = window.innerWidth <= 768 ? "di bawah" : "di samping";
  }

  updatePosisiLayanan();
  window.addEventListener("resize", updatePosisiLayanan);

  const btnChatAdmin = document.getElementById("btnChatAdmin");
  const nomorWA = "6285725049462";
  const pesanOtomatis = "Halo Admin, saya ingin bertanya tentang layanan Anda.";

  if (btnChatAdmin) {
    btnChatAdmin.addEventListener("click", () => {
      btnChatAdmin.classList.add("is-pressed");
      const urlWA = `https://wa.me/${nomorWA}?text=${encodeURIComponent(pesanOtomatis)}`;
      setTimeout(() => {
        btnChatAdmin.classList.remove("is-pressed");
        window.open(urlWA, "_blank", "noopener,noreferrer");
      }, 180);
    });
  }

})();



(function () {
  "use strict";
 
  const banner   = document.getElementById("dazorecBanner");
  const cardArea = document.getElementById("cardArea");
  const cardTilt = document.getElementById("cardTilt");
  const flipCard = document.getElementById("flipCard");
  const claimBtn = document.getElementById("claimBtn");
  const textArea = document.getElementById("textArea");
  const textTilt = document.getElementById("textTilt");
  if (!banner || !cardArea || !cardTilt || !flipCard) return;
 
  const glow = banner.querySelector(".banner-ambient-glow");
  const grid = banner.querySelector(".banner-bg-grid");
 
  // ---------- Pengaturan (ubah di sini) ----------
  const CFG = {
    persp: 1000,                                 // px jarak perspektif 3D
    card: { tilt: 24, shift: 16, zoom: 0.05 },   // derajat, px, penambahan skala saat kursor dekat
    text: { tilt: 8,  shift: 8 },
    glow: { x: 30, y: 16 },                      // px gerak cahaya ambient
    grid: { x: 9,  y: 6 },                       // px gerak grid (berlawanan arah)
    far:  0.55,                                  // kekuatan gerak saat kursor jauh (0..1); dekat = 1
    idleFps: 30,                                 // batas fps saat mode goyang sendiri
    flip: {
      duration: 950,                             // ms, lama gerak "pop"
      lift: 12,                                  // px kartu terangkat (pada ukuran kartu 250px)
      pop: 1.06,                                 // skala puncak saat pop
      wobble: 2.5,                               // derajat goyang kecil (rotateZ, tidak menyempitkan lebar)
      auto: 6000                                 // jeda auto-flip (ms)
    }
  };
 
  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqCoarse = window.matchMedia("(hover: none), (pointer: coarse)");
 
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f2 = (v) => (Math.round(v * 100) / 100);
 
  // ---------- Elemen tambahan (dibuat otomatis, HTML tidak perlu diubah) ----------
  const glares = [];
  flipCard.querySelectorAll(".card-face").forEach((face) => {
    const el = document.createElement("i");
    el.className = "card-glare";
    el.setAttribute("aria-hidden", "true");
    face.appendChild(el);
    glares.push({ el, sign: 1 });   // kedua sisi menghadap depan, arah geser sama
  });
  const shadow = document.createElement("i");
  shadow.className = "card-shadow";
  shadow.setAttribute("aria-hidden", "true");
  cardArea.appendChild(shadow);
 
  // =====================================================================
  // 1) TUKAR SISI KARTU (tanpa putar sumbu)
  //    - Sisi depan/belakang: crossfade lewat CSS transition (class .is-flipped)
  //    - "Pop": kartu terangkat, membesar tipis, goyang kecil lalu mendarat (Web Animations)
  // =====================================================================
  let flipped = false;
  let popAnim = null;
  let autoTimer = null;
 
  function pop() {
    if (popAnim || !flipCard.animate || mqReduce.matches) return;   // pop yang sedang jalan dibiarkan selesai
    const F = CFG.flip;
    const u = (cardArea.offsetWidth || 250) / 250;
    const lift = F.lift * u;
    const anim = flipCard.animate(
      [
        { transform: "translate3d(0,0,0) scale(1) rotate(0deg)" },
        { transform: "translate3d(0," + (-lift) + "px,0) scale(" + F.pop + ") rotate(" + (-F.wobble) + "deg)", offset: 0.3 },
        { transform: "translate3d(0," + (-lift * 0.5) + "px,0) scale(" + (1 + (F.pop - 1) * 0.6) + ") rotate(" + (F.wobble * 0.7) + "deg)", offset: 0.62 },
        { transform: "translate3d(0,0,0) scale(1) rotate(0deg)" }
      ],
      { duration: F.duration, easing: "cubic-bezier(0.45, 0, 0.25, 1)" }
    );
    popAnim = anim;
    anim.onfinish = anim.oncancel = function () { if (popAnim === anim) popAnim = null; };
  }
 
  function flip() {
    flipped = !flipped;
    flipCard.classList.toggle("is-flipped", flipped);   // memicu crossfade (CSS)
    pop();
  }
 
  function startAuto() {
    stopAuto();
    if (mqReduce.matches) return;
    autoTimer = setInterval(function () {
      if (visible && !document.hidden && !pressed) flip();
    }, CFG.flip.auto);
  }
  function stopAuto() { clearInterval(autoTimer); autoTimer = null; }
 
  flipCard.addEventListener("click", function () {
    flip();
    if (visible) startAuto();          // reset hitungan auto-flip
  });
 
  if (claimBtn) {
    claimBtn.addEventListener("click", function (e) {
      e.stopPropagation();             // jangan ikut memutar kartu
      alert("Silakan pilih layanan di menu sebelah kiri untuk klaim Diskon 20%!");
    });
  }
 
  // =====================================================================
  // 2) LOOK-AT: kartu & teks mengikuti kursor dari mana saja
  // =====================================================================
  let vw = window.innerWidth, vh = window.innerHeight;
  const geo = {
    card: { cx: 0, cy: 0, w: 250 },
    text: { cx: 0, cy: 0, on: false }
  };
  let dirty = true;
  let visible = false;
  let pointerActive = false;
  let pressed = false;
  let px = 0, py = 0;
  let touchTimer = null;
 
  // Posisi di-cache; hanya diukur ulang saat scroll/resize (bukan tiap frame)
  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    let r = cardArea.getBoundingClientRect();
    geo.card.cx = r.left + r.width / 2;
    geo.card.cy = r.top + r.height / 2;
    geo.card.w = r.width;
    if (textArea && textArea.getClientRects().length) {
      r = textArea.getBoundingClientRect();
      geo.text.cx = r.left + r.width / 2;
      geo.text.cy = r.top + r.height / 2;
      geo.text.on = true;
    } else {
      geo.text.on = false;
    }
    dirty = false;
  }
 
  // Seberapa jauh & ke arah mana "mata" harus menoleh (nx, ny: -1..1), k: kekuatan
  function look(g, t, phase) {
    if (pointerActive) {
      const dx = px - g.cx, dy = py - g.cy;
      const nx = clamp(dx / (vw * 0.5), -1, 1);
      const ny = clamp(dy / (vh * 0.5), -1, 1);
      const prox = 1 - clamp(Math.hypot(dx, dy) / (Math.hypot(vw, vh) * 0.5), 0, 1);
      return { nx: nx, ny: ny, k: CFG.far + (1 - CFG.far) * prox, prox: prox };
    }
    // Mode goyang sendiri (tanpa kursor)
    let ny = Math.cos(t * 0.6 + 1 + phase) * 0.4;
    if (mqCoarse.matches) {
      // HP: kemiringan vertikal ikut posisi banner saat di-scroll
      ny = clamp(ny * 0.6 + clamp((g.cy - vh / 2) / (vh / 2), -1, 1) * 0.7, -1, 1);
    }
    return { nx: Math.sin(t * 0.8 + phase) * 0.55, ny: ny, k: 0.8, prox: 0.35 };
  }
 
  // Nilai sekarang (cur), tujuan (tar), dan kecepatan mengikuti (0..1 per ~16ms)
  const FOLLOW = {
    rx: 0.10, ry: 0.10, x: 0.09, y: 0.09, s: 0.12,
    gx: 0.16, gy: 0.16, go: 0.12,
    trx: 0.07, try_: 0.07, tx: 0.06, ty: 0.06,
    bx: 0.05, by: 0.05
  };
  const KEYS = Object.keys(FOLLOW);
  const cur = {}, tar = {};
  KEYS.forEach((k) => { cur[k] = 0; tar[k] = 0; });
  cur.s = tar.s = 1;
 
  function setTargets(now) {
    const t = now / 1000;
    const c = look(geo.card, t, 0);
    const C = CFG.card;
    tar.ry = c.nx * C.tilt * c.k;
    tar.rx = -c.ny * C.tilt * c.k;
    tar.x  = c.nx * C.shift * c.k;
    tar.y  = c.ny * C.shift * 0.6 * c.k;
    tar.s  = (1 + C.zoom * c.prox) * (pressed ? 0.95 : 1);
    tar.gx = c.nx * geo.card.w * 0.5;
    tar.gy = c.ny * geo.card.w * 0.35;
    tar.go = pointerActive ? 0.25 + 0.75 * c.prox : 0.4;
    tar.bx = c.nx;
    tar.by = c.ny;
 
    if (geo.text.on) {
      const d = look(geo.text, t, 1.3);
      tar.try_ = d.nx * CFG.text.tilt * d.k;
      tar.trx  = -d.ny * CFG.text.tilt * d.k;
      tar.tx   = d.nx * CFG.text.shift * d.k;
      tar.ty   = d.ny * CFG.text.shift * 0.6 * d.k;
    }
  }
 
  function apply() {
    cardTilt.style.transform =
      "perspective(" + CFG.persp + "px) translate3d(" + f2(cur.x) + "px," + f2(cur.y) + "px,0) rotateX(" + f2(cur.rx) +
      "deg) rotateY(" + f2(cur.ry) + "deg) scale(" + cur.s.toFixed(3) + ")";
 
    for (let i = 0; i < glares.length; i++) {
      const g = glares[i];
      g.el.style.transform = "translate3d(" + f2(cur.gx * g.sign) + "px," + f2(cur.gy) + "px,0)";
      g.el.style.opacity = cur.go.toFixed(2);
    }
    shadow.style.translate = f2(cur.x * 1.4) + "px 0";
 
    if (geo.text.on && textTilt) {
      textTilt.style.transform =
        "perspective(" + CFG.persp + "px) translate3d(" + f2(cur.tx) + "px," + f2(cur.ty) + "px,0) rotateX(" + f2(cur.trx) +
        "deg) rotateY(" + f2(cur.try_) + "deg)";
    }
    if (glow) glow.style.translate = f2(cur.bx * CFG.glow.x) + "px " + f2(cur.by * CFG.glow.y) + "px";
    if (grid) grid.style.translate = f2(-cur.bx * CFG.grid.x) + "px " + f2(-cur.by * CFG.grid.y) + "px";
  }
 
  function rest() {
    KEYS.forEach((k) => { tar[k] = 0; });
    tar.s = 1;
    KEYS.forEach((k) => { cur[k] = tar[k]; });
    apply();
  }
 
  // ---------- Loop tunggal ----------
  let raf = 0;
  let lastDraw = 0;
 
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
 
    const idle = !pointerActive;
    if (idle && now - lastDraw < 1000 / CFG.idleFps - 1) {   // batasi fps saat idle
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(now - (lastDraw || now - 16.7), 64);
    lastDraw = now;
 
    if (dirty) measure();
    setTargets(now);
 
    let moving = false;
    for (let i = 0; i < KEYS.length; i++) {
      const k = KEYS[i];
      const step = 1 - Math.pow(1 - FOLLOW[k], dt / 16.667);   // independen dari refresh rate
      const d = tar[k] - cur[k];
      cur[k] += d * step;
      if (Math.abs(d) > 0.01) moving = true;
    }
    apply();
 
    if (moving || idle) raf = requestAnimationFrame(frame);    // diam & ada kursor -> berhenti total
  }
 
  function request() {
    if (raf || !visible || document.hidden || mqReduce.matches) return;
    lastDraw = 0;
    raf = requestAnimationFrame(frame);
  }
 
  // ---------- Input ----------
  function onPointer(e) {
    px = e.clientX;
    py = e.clientY;
    pointerActive = true;
    if (e.pointerType && e.pointerType !== "mouse") {
      // Sentuhan: setelah jari lepas, kembali ke mode goyang sendiri
      clearTimeout(touchTimer);
      touchTimer = setTimeout(function () { pointerActive = false; request(); }, 1400);
    }
    request();
  }
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  document.documentElement.addEventListener("mouseleave", function () { pointerActive = false; request(); });
  window.addEventListener("blur", function () { pointerActive = false; });
 
  // Efek tekan pada kartu
  const press = function (v) { return function () { pressed = v; request(); }; };
  flipCard.addEventListener("pointerdown", press(true));
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    flipCard.addEventListener(ev, press(false));
  });
 
  // Scroll/resize: cukup tandai posisi perlu diukur ulang (capture: body bisa jadi scroller)
  window.addEventListener("scroll", function () { dirty = true; request(); }, { passive: true, capture: true });
  window.addEventListener("resize", function () { dirty = true; request(); });
 
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { stopAuto(); } else if (visible) { startAuto(); request(); }
  });
 
  // ---------- Aktif hanya saat banner terlihat ----------
  function setVisible(v) {
    if (v === visible) return;
    visible = v;
    if (v) {
      dirty = true;
      startAuto();
      request();
    } else {
      stopAuto();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
  }
 
  if (mqReduce.matches) {
    rest();                         // tanpa tilt/goyang; flip tetap bisa diklik
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      setVisible(entries[entries.length - 1].isIntersecting);
    }, { rootMargin: "120px 0px" }).observe(banner);
  } else {
    setVisible(true);
  }
 
  mqReduce.addEventListener && mqReduce.addEventListener("change", function () {
    if (mqReduce.matches) { stopAuto(); rest(); } else { if (visible) startAuto(); request(); }
  });
})();