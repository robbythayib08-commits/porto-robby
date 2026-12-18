/**
 * Public Encrypted Portfolio Viewer
 * Loads portfolio.enc.json, unlocks strictly with password via AES-256-GCM,
 * invalidates stale sessions when password/version changes, and renders bilingual UI.
 */

(() => {
  const SESSION_KEY_DATA = "porto_decrypted_payload_v1";
  const SESSION_KEY_VER = "porto_encrypted_version_v1";
  const LANG_KEY = "porto_lang";

  let currentLang = localStorage.getItem(LANG_KEY) || "id";
  let encryptedBundle = null;
  let portfolioData = null;
  let activeJourneyFilter = "all";
  let failedAttempts = 0;
  let lockUntil = 0;

  const el = {
    gateScreen: document.getElementById("gateScreen"),
    portfolioView: document.getElementById("portfolioView"),
    unlockForm: document.getElementById("unlockForm"),
    passwordInput: document.getElementById("passwordInput"),
    togglePasswordBtn: document.getElementById("togglePasswordBtn"),
    unlockBtn: document.getElementById("unlockBtn"),
    gateError: document.getElementById("gateError"),
    lockSessionBtn: document.getElementById("lockSessionBtn"),
    musicToggleBtn: document.getElementById("musicToggleBtn"),
    musicLabel: document.getElementById("musicLabel"),
    techCanvas: document.getElementById("techCanvas"),
    prototypeBanner: document.getElementById("prototypeBanner"),
    navBrandName: document.getElementById("navBrandName"),
    heroFullName: document.getElementById("heroFullName"),
    heroTagline: document.getElementById("heroTagline"),
    heroBio: document.getElementById("heroBio"),
    metaFullName: document.getElementById("metaFullName"),
    metaNickname: document.getElementById("metaNickname"),
    metaGameName: document.getElementById("metaGameName"),
    metaUniversity: document.getElementById("metaUniversity"),
    profilePhotoFrame: document.getElementById("profilePhotoFrame"),
    profilePhotoImg: document.getElementById("profilePhotoImg"),
    profileIgnBadge: document.getElementById("profileIgnBadge"),
    journeyTabs: document.getElementById("journeyTabs"),
    journeyGrid: document.getElementById("journeyGrid"),
    codingSkillsList: document.getElementById("codingSkillsList"),
    sportsSkillsList: document.getElementById("sportsSkillsList"),
    hobbiesGrid: document.getElementById("hobbiesGrid"),
    favoritesGrid: document.getElementById("favoritesGrid"),
    projectsGrid: document.getElementById("projectsGrid"),
    certsGrid: document.getElementById("certsGrid"),
    contactsGrid: document.getElementById("contactsGrid"),
    encUpdatedAt: document.getElementById("encUpdatedAt"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCaption: document.getElementById("lightboxCaption"),
    lightboxClose: document.getElementById("lightboxClose"),
  };

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.id[key] || key;
  }

  function pickLang(obj) {
    if (obj == null) return "";
    if (typeof obj === "string") return obj;
    return obj[currentLang] || obj.id || obj.en || "";
  }

  function applyStaticI18n() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      node.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      const key = node.getAttribute("data-i18n-placeholder");
      node.placeholder = t(key);
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === currentLang);
    });
    if (portfolioData) {
      renderPortfolio();
    }
    updateMusicButton();
  }

  let typewriterTimer = null;
  function runTypewriter(node, fullText) {
    if (typewriterTimer) clearInterval(typewriterTimer);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = fullText;
      return;
    }
    let idx = 0;
    node.textContent = "";
    typewriterTimer = setInterval(() => {
      idx += 1;
      node.textContent = fullText.slice(0, idx);
      if (idx >= fullText.length) {
        clearInterval(typewriterTimer);
        typewriterTimer = null;
      }
    }, 24);
  }

  let revealObserver = null;
  function observeReveals() {
    if (revealObserver) revealObserver.disconnect();
    const targets = document.querySelectorAll(".media-card, .panel-box, .contact-card, .hero-card, .identity-card");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      targets.forEach((n) => n.classList.add("is-visible"));
      return;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    targets.forEach((node) => {
      node.classList.add("reveal-card");
      revealObserver.observe(node);
    });
  }

  function updateMusicButton() {
    if (!el.musicToggleBtn || !el.musicLabel) return;
    const playing = typeof PortfolioMusic !== "undefined" && PortfolioMusic.getState();
    el.musicToggleBtn.classList.toggle("playing", playing);
    el.musicLabel.textContent = playing ? t("musicOn") : t("musicOff");
  }

  function initTechCanvas() {
    const canvas = el.techCanvas;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const count = window.innerWidth < 768 ? 28 : 54;
    const particles = [];

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: Math.random() * 1.8 + 1.1,
        cyan: i % 3 !== 0,
      });
    }

    function frame() {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;

        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = a.cyan ? "rgba(34, 211, 238, 0.55)" : "rgba(16, 185, 129, 0.5)";
        ctx.fill();

        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - dist / 130) * 0.14})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function showGateError(message) {
    el.gateError.textContent = message;
    el.gateError.classList.remove("hidden");
  }

  function hideGateError() {
    el.gateError.classList.add("hidden");
    el.gateError.textContent = "";
  }

  function openLightbox(src, caption) {
    if (!src) return;
    el.lightboxImg.src = src;
    el.lightboxCaption.textContent = caption || "";
    el.lightbox.classList.remove("hidden");
  }

  function closeLightbox() {
    el.lightbox.classList.add("hidden");
    el.lightboxImg.src = "";
  }

  function createSvgFallback(label) {
    const safe = String(label || "Photo").replace(/[<>&"']/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b1324"/>
          <stop offset="100%" stop-color="#11223a"/>
        </linearGradient>
      </defs>
      <rect width="600" height="400" fill="url(#g)"/>
      <circle cx="300" cy="170" r="46" fill="none" stroke="#22d3ee" stroke-width="3"/>
      <text x="300" y="255" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="22">${safe}</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function safeUrl(url) {
    if (!url) return "#";
    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:") {
        return parsed.href;
      }
    } catch (_) {
      return "#";
    }
    return "#";
  }

  function renderMediaCard({ image, badge, meta, title, desc, tags = [], links = [] }) {
    const card = document.createElement("article");
    card.className = "media-card";

    const imgWrap = document.createElement("div");
    imgWrap.className = "card-image-wrap";
    const img = document.createElement("img");
    const imgSrc = image || createSvgFallback(title);
    img.src = imgSrc;
    img.alt = title;
    img.loading = "lazy";
    imgWrap.appendChild(img);

    if (badge) {
      const badgeEl = document.createElement("span");
      badgeEl.className = "card-type-badge";
      badgeEl.textContent = badge;
      imgWrap.appendChild(badgeEl);
    }

    imgWrap.addEventListener("click", () => openLightbox(imgSrc, `${title}${meta ? " — " + meta : ""}`));

    const body = document.createElement("div");
    body.className = "card-body";

    if (meta) {
      const metaEl = document.createElement("div");
      metaEl.className = "card-meta";
      metaEl.textContent = meta;
      body.appendChild(metaEl);
    }

    const titleEl = document.createElement("h4");
    titleEl.className = "card-title";
    titleEl.textContent = title;
    body.appendChild(titleEl);

    if (desc) {
      const descEl = document.createElement("p");
      descEl.className = "card-desc";
      descEl.textContent = desc;
      body.appendChild(descEl);
    }

    if (tags.length) {
      const tagRow = document.createElement("div");
      tagRow.className = "tag-row";
      tags.forEach((tg) => {
        const span = document.createElement("span");
        span.className = "tag";
        span.textContent = tg;
        tagRow.appendChild(span);
      });
      body.appendChild(tagRow);
    }

    if (links.length) {
      const linkRow = document.createElement("div");
      linkRow.className = "card-links";
      links.forEach((lnk) => {
        const a = document.createElement("a");
        a.className = "link-btn";
        a.href = safeUrl(lnk.url);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = lnk.label;
        linkRow.appendChild(a);
      });
      body.appendChild(linkRow);
    }

    card.appendChild(imgWrap);
    card.appendChild(body);
    return card;
  }

  function renderSkillList(container, items) {
    container.innerHTML = "";
    (items || []).forEach((item) => {
      const row = document.createElement("div");
      row.className = "skill-item";

      const head = document.createElement("div");
      head.className = "skill-head";

      const name = document.createElement("span");
      name.className = "skill-name";
      name.textContent = pickLang(item.name);

      const level = document.createElement("span");
      level.className = "skill-level";
      const pct = Math.max(5, Math.min(100, Number(item.level) || 75));
      level.textContent = `${pct}%`;

      head.appendChild(name);
      head.appendChild(level);

      const track = document.createElement("div");
      track.className = "skill-bar-track";
      const fill = document.createElement("div");
      fill.className = "skill-bar-fill";
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      row.appendChild(head);
      row.appendChild(track);

      const noteText = pickLang(item.note);
      if (noteText) {
        const note = document.createElement("div");
        note.className = "skill-note";
        note.textContent = noteText;
        row.appendChild(note);
      }

      container.appendChild(row);
    });
  }

  function renderJourney() {
    el.journeyGrid.innerHTML = "";
    const entries = (portfolioData.journey || []).filter(
      (item) => activeJourneyFilter === "all" || item.category === activeJourneyFilter
    );

    const categoryBadgeMap = {
      school: { id: "Sekolah", en: "School" },
      lived: { id: "Tempat Tinggal", en: "Lived Here" },
      travel: { id: "Perjalanan", en: "Travel" },
    };

    entries.forEach((item) => {
      const badge = pickLang(categoryBadgeMap[item.category] || item.category);
      const card = renderMediaCard({
        image: item.photo,
        badge,
        meta: `${item.period || ""} • ${item.location || ""}`.replace(/^ • | • $/g, ""),
        title: pickLang(item.title),
        desc: pickLang(item.description),
      });
      el.journeyGrid.appendChild(card);
    });
  }

  function renderPortfolio() {
    if (!portfolioData) return;
    const p = portfolioData.profile || {};

    el.prototypeBanner.classList.toggle("hidden", !portfolioData.isPrototype);
    el.navBrandName.textContent = p.nickname || p.fullName || "PORTO";
    el.heroFullName.textContent = p.fullName || "-";
    runTypewriter(el.heroTagline, pickLang(p.tagline));
    el.heroBio.textContent = pickLang(p.bio);
    el.metaFullName.textContent = p.fullName || "-";
    el.metaNickname.textContent = p.nickname || "-";
    el.metaGameName.textContent = p.gameName || "-";
    el.metaUniversity.textContent = pickLang(p.university);
    el.profileIgnBadge.textContent = `IGN // ${p.gameName || "-"}`;

    const profileImg = p.photo || createSvgFallback(p.nickname || "Profile");
    el.profilePhotoImg.src = profileImg;
    el.profilePhotoFrame.onclick = () => openLightbox(profileImg, `${p.fullName} (${p.gameName})`);

    renderJourney();
    renderSkillList(el.codingSkillsList, portfolioData.codingSkills);
    renderSkillList(el.sportsSkillsList, portfolioData.sportsSkills);

    el.hobbiesGrid.innerHTML = "";
    (portfolioData.hobbies || []).forEach((h) => {
      el.hobbiesGrid.appendChild(
        renderMediaCard({
          image: h.photo,
          badge: pickLang(h.tag),
          title: pickLang(h.name),
          desc: pickLang(h.description),
        })
      );
    });

    el.favoritesGrid.innerHTML = "";
    (portfolioData.favorites || []).forEach((f) => {
      el.favoritesGrid.appendChild(
        renderMediaCard({
          image: f.photo,
          badge: pickLang(f.type),
          title: pickLang(f.name),
          desc: pickLang(f.description),
        })
      );
    });

    el.projectsGrid.innerHTML = "";
    (portfolioData.projects || []).forEach((proj) => {
      const links = [];
      if (proj.demoUrl) links.push({ label: t("demoLink"), url: proj.demoUrl });
      if (proj.repoUrl) links.push({ label: t("repoLink"), url: proj.repoUrl });
      el.projectsGrid.appendChild(
        renderMediaCard({
          image: proj.photo,
          badge: proj.year || "Project",
          title: pickLang(proj.title),
          desc: pickLang(proj.description),
          tags: proj.techStack || [],
          links,
        })
      );
    });

    el.certsGrid.innerHTML = "";
    const certs = portfolioData.certificates || [];
    if (certs.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "empty-state-box";
      emptyBox.textContent =
        currentLang === "id"
          ? "Foto sertifikat belum diunggah dan akan segera ditambahkan."
          : "Certificate photos have not been uploaded yet and will be added soon.";
      el.certsGrid.appendChild(emptyBox);
    } else {
      certs.forEach((cert) => {
        const links = [];
        if (cert.credentialUrl) links.push({ label: t("credentialLabel"), url: cert.credentialUrl });
        el.certsGrid.appendChild(
          renderMediaCard({
            image: cert.photo,
            badge: cert.year || "Cert",
            meta: cert.issuer || "",
            title: pickLang(cert.title),
            desc: pickLang(cert.description),
            links,
          })
        );
      });
    }

    el.contactsGrid.innerHTML = "";
    (portfolioData.contacts || []).forEach((c) => {
      const a = document.createElement("a");
      a.className = "contact-card";
      a.href = safeUrl(c.url);
      a.target = "_blank";
      a.rel = "noopener noreferrer";

      if (c.avatar) {
        const img = document.createElement("img");
        img.className = "contact-avatar";
        img.src = c.avatar;
        img.alt = c.platform || "Avatar";
        a.appendChild(img);
      }

      const info = document.createElement("div");
      info.className = "contact-info";

      const platform = document.createElement("span");
      platform.className = "contact-platform";
      platform.textContent = c.platform || "Contact";

      const handle = document.createElement("span");
      handle.className = "contact-handle";
      handle.textContent = c.value || "-";

      info.appendChild(platform);
      info.appendChild(handle);
      a.appendChild(info);
      el.contactsGrid.appendChild(a);
    });

    if (encryptedBundle && encryptedBundle.updatedAt) {
      el.encUpdatedAt.textContent = new Date(encryptedBundle.updatedAt).toLocaleString(
        currentLang === "id" ? "id-ID" : "en-US"
      );
    }
    observeReveals();
  }

  function showPortfolio(data) {
    portfolioData = data;
    el.gateScreen.classList.add("hidden");
    el.portfolioView.classList.remove("hidden");
    renderPortfolio();
  }

  function lockSession() {
    if (typeof PortfolioMusic !== "undefined") {
      PortfolioMusic.stop();
      updateMusicButton();
    }
    portfolioData = null;
    sessionStorage.removeItem(SESSION_KEY_DATA);
    sessionStorage.removeItem(SESSION_KEY_VER);
    el.passwordInput.value = "";
    el.portfolioView.classList.add("hidden");
    el.gateScreen.classList.remove("hidden");
    hideGateError();
  }

  async function init() {
    initTechCanvas();
    applyStaticI18n();

    try {
      const res = await fetch(`portfolio.enc.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      encryptedBundle = await res.json();
    } catch (err) {
      showGateError(t("loadError"));
      return;
    }

    // Restore session ONLY if encryptedBundle.version matches (so password changes immediately invalidate old sessions!)
    const savedVer = sessionStorage.getItem(SESSION_KEY_VER);
    const savedPayload = sessionStorage.getItem(SESSION_KEY_DATA);
    if (savedVer && savedPayload && encryptedBundle.version && savedVer === encryptedBundle.version) {
      try {
        showPortfolio(JSON.parse(savedPayload));
      } catch (_) {
        lockSession();
      }
    }
  }

  el.unlockForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideGateError();

    const now = Date.now();
    if (now < lockUntil) {
      const sec = Math.ceil((lockUntil - now) / 1000);
      showGateError(t("cooldownMsg").replace("{sec}", String(sec)));
      return;
    }

    if (!encryptedBundle) {
      showGateError(t("loadError"));
      return;
    }

    const pwd = el.passwordInput.value;
    el.unlockBtn.disabled = true;
    el.unlockBtn.textContent = t("unlockingBtn");

    try {
      const decrypted = await PortfolioCrypto.decryptJSON(encryptedBundle, pwd);
      failedAttempts = 0;
      sessionStorage.setItem(SESSION_KEY_VER, encryptedBundle.version || "");
      sessionStorage.setItem(SESSION_KEY_DATA, JSON.stringify(decrypted));
      if (typeof PortfolioMusic !== "undefined") {
        await PortfolioMusic.start();
        updateMusicButton();
      }
      showPortfolio(decrypted);
    } catch (_) {
      failedAttempts += 1;
      if (failedAttempts >= 5) {
        lockUntil = Date.now() + 15000;
        failedAttempts = 0;
      }
      showGateError(t("wrongPassword"));
    } finally {
      el.unlockBtn.disabled = false;
      el.unlockBtn.textContent = t("unlockBtn");
    }
  });

  el.togglePasswordBtn.addEventListener("click", () => {
    const isPwd = el.passwordInput.type === "password";
    el.passwordInput.type = isPwd ? "text" : "password";
    el.togglePasswordBtn.textContent = isPwd ? "HIDE" : "EYE";
  });

  el.lockSessionBtn.addEventListener("click", lockSession);

  if (el.musicToggleBtn) {
    el.musicToggleBtn.addEventListener("click", async () => {
      if (typeof PortfolioMusic === "undefined") return;
      await PortfolioMusic.toggle();
      updateMusicButton();
    });
  }

  el.journeyTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-tab");
    if (!btn) return;
    activeJourneyFilter = btn.getAttribute("data-filter") || "all";
    el.journeyTabs.querySelectorAll(".filter-tab").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    renderJourney();
    observeReveals();
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentLang = btn.getAttribute("data-lang") || "id";
      localStorage.setItem(LANG_KEY, currentLang);
      applyStaticI18n();
    });
  });

  el.lightboxClose.addEventListener("click", closeLightbox);
  el.lightbox.addEventListener("click", (e) => {
    if (e.target === el.lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });

  init();
})();
