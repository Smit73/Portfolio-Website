(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Enable progressive blur-to-sharp reveal styles strictly once JS runs.
  if (!prefersReducedMotion) {
    document.documentElement.classList.add("js-ready");
  }

  /* ------------------------------------------------------------------------
     1. Staggered Blur-to-Sharp Scroll Reveal (IntersectionObserver)
     ------------------------------------------------------------------------ */
  const revealNodes = document.querySelectorAll(".reveal");

  function settleReveal(node) {
    // Clear reveal delay and blur filter layer once entrance settles so hover stays snappy.
    window.setTimeout(() => {
      node.classList.add("is-settled");
    }, 950);
  }

  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            settleReveal(entry.target);
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" },
    );

    for (const node of revealNodes) {
      revealObserver.observe(node);
    }
  } else {
    for (const node of revealNodes) {
      node.classList.add("is-visible", "is-settled");
    }
  }

  /* ------------------------------------------------------------------------
     1b. Viewport-Aware Vignette Playback (Pause off-screen animations)
     ------------------------------------------------------------------------ */
  const vignetteNodes = document.querySelectorAll(".vignette");
  if (!prefersReducedMotion && "IntersectionObserver" in window && vignetteNodes.length > 0) {
    const vignetteObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle("is-in-view", entry.isIntersecting);
        }
      },
      { threshold: 0.15 },
    );

    for (const node of vignetteNodes) {
      vignetteObserver.observe(node);
    }
  } else {
    for (const node of vignetteNodes) {
      node.classList.add("is-in-view");
    }
  }

  /* ------------------------------------------------------------------------
     2. Adaptive Sticky Glass Nav (Light <-> Dark Pro band) + Active Link
     ------------------------------------------------------------------------ */
  const siteNav = document.getElementById("site-nav");
  const darkSections = Array.from(document.querySelectorAll('[data-nav-theme="dark"]'));
  const navSectionLinks = Array.from(document.querySelectorAll("[data-section-link]"));
  const trackedSections = ["work", "skills", "about", "contact"]
    .map((id) => document.getElementById(id))
    .filter((el) => el !== null);

  function syncNavAppearance() {
    if (!siteNav) return;
    const navHeight = siteNav.getBoundingClientRect().height || 52;
    const probeY = navHeight * 0.55;

    let overDark = false;
    for (const sec of darkSections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom >= probeY) {
        overDark = true;
        break;
      }
    }
    siteNav.classList.toggle("nav--dark", overDark);

    // Highlight active section in desktop nav
    let activeId = "";
    const markerY = window.innerHeight * 0.35;
    for (const sec of trackedSections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= markerY) {
        activeId = sec.id;
      }
    }
    for (const link of navSectionLinks) {
      link.classList.toggle("is-active", link.dataset.sectionLink === activeId);
    }
  }

  /* ------------------------------------------------------------------------
     3. Scroll-Progress Perspective Tilt on Flagship Showcase Frame
     ------------------------------------------------------------------------ */
  const showcaseStage = document.getElementById("showcase-stage");
  const showcaseFrame = document.getElementById("showcase-frame");

  function syncShowcasePerspective() {
    if (!showcaseStage || !showcaseFrame) return;
    if (prefersReducedMotion) {
      showcaseFrame.style.transform = "";
      return;
    }

    const rect = showcaseStage.getBoundingClientRect();
    const viewH = window.innerHeight || 900;
    const stageCenter = rect.top + rect.height * 0.45;
    const startY = viewH * 0.98;
    const targetY = viewH * 0.52;
    const rawProgress = (startY - stageCenter) / Math.max(1, startY - targetY);
    const clamped = Math.max(0, Math.min(1, rawProgress));
    const eased = 1 - Math.pow(1 - clamped, 2.2);

    const rotateX = 5 * (1 - eased);
    const scale = 0.965 + eased * 0.035;
    const translateY = 14 * (1 - eased);

    showcaseFrame.style.transform =
      `perspective(1200px) rotateX(${rotateX.toFixed(3)}deg) scale(${scale.toFixed(4)}) translateY(${translateY.toFixed(2)}px)`;
  }

  let scrollRafPending = false;
  function onScrollOrResize() {
    if (scrollRafPending) return;
    scrollRafPending = true;
    window.requestAnimationFrame(() => {
      scrollRafPending = false;
      syncNavAppearance();
      syncShowcasePerspective();
    });
  }

  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });
  syncNavAppearance();
  syncShowcasePerspective();

  /* ------------------------------------------------------------------------
     4. Cursor-Tracking Radial Spotlight Glow (#showcase-frame & .pro-card)
     ------------------------------------------------------------------------ */
  const flagshipSection = document.getElementById("work");

  if (flagshipSection && !prefersReducedMotion && hasFinePointer) {
    let activeSpotTarget = null;
    let pointerRafPending = false;
    let latestPointerEvent = null;

    function clearActiveSpot() {
      if (activeSpotTarget) {
        activeSpotTarget.classList.remove("is-spotlit");
        activeSpotTarget = null;
      }
    }

    function applySpotlightFrame() {
      pointerRafPending = false;
      const event = latestPointerEvent;
      if (!event) return;

      const target = event.target instanceof Element ? event.target.closest("[data-spotlight]") : null;
      if (!target || !flagshipSection.contains(target)) {
        clearActiveSpot();
        return;
      }

      if (activeSpotTarget && activeSpotTarget !== target) {
        activeSpotTarget.classList.remove("is-spotlit");
      }
      activeSpotTarget = target;

      const rect = target.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      target.style.setProperty("--mx", `${mx.toFixed(1)}px`);
      target.style.setProperty("--my", `${my.toFixed(1)}px`);
      target.classList.add("is-spotlit");
    }

    flagshipSection.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
          return;
        }
        latestPointerEvent = event;
        if (!pointerRafPending) {
          pointerRafPending = true;
          window.requestAnimationFrame(applySpotlightFrame);
        }
      },
      { passive: true },
    );

    flagshipSection.addEventListener("pointerleave", () => {
      latestPointerEvent = null;
      clearActiveSpot();
    });
  }

  /* ------------------------------------------------------------------------
     5. Accessible Mobile Drawer
     ------------------------------------------------------------------------ */
  const menuBtn = document.getElementById("nav-menu-btn");
  const mobileDrawer = document.getElementById("mobile-drawer");

  function setDrawerOpen(open) {
    if (!menuBtn || !mobileDrawer) return;
    menuBtn.setAttribute("aria-expanded", String(open));
    mobileDrawer.hidden = !open;
  }

  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener("click", () => {
      const isOpen = menuBtn.getAttribute("aria-expanded") === "true";
      setDrawerOpen(!isOpen);
    });

    for (const link of mobileDrawer.querySelectorAll("a")) {
      link.addEventListener("click", () => setDrawerOpen(false));
    }

    window.addEventListener("resize", () => {
      if (window.innerWidth > 768) {
        setDrawerOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Accessible Dungeon Escape Video Demo Modal
     ------------------------------------------------------------------------ */
  const demoModal = document.getElementById("demo-modal");
  const demoModalClose = document.getElementById("demo-modal-close");
  const demoVideo = document.getElementById("demo-modal-video");
  let lastFocusedBeforeModal = null;

  function openDemoModal() {
    if (!demoModal) return;
    lastFocusedBeforeModal = document.activeElement;
    demoModal.hidden = false;
    document.body.style.overflow = "hidden";
    if (demoVideo && typeof demoVideo.play === "function") {
      demoVideo.currentTime = 0;
      const playPromise = demoVideo.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Autoplay may be blocked; native video controls remain visible.
        });
      }
    }
    if (demoModalClose) {
      demoModalClose.focus();
    }
  }

  function closeDemoModal() {
    if (!demoModal || demoModal.hidden) return;
    demoModal.hidden = true;
    document.body.style.overflow = "";
    if (demoVideo && typeof demoVideo.pause === "function") {
      demoVideo.pause();
    }
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
  }

  for (const trigger of document.querySelectorAll('[data-open-demo="dungeon"]')) {
    trigger.addEventListener("click", openDemoModal);
  }

  if (demoModalClose) {
    demoModalClose.addEventListener("click", closeDemoModal);
  }

  if (demoModal) {
    demoModal.addEventListener("click", (event) => {
      if (event.target === demoModal) {
        closeDemoModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeDemoModal();
      setDrawerOpen(false);
    }
  });

  /* ------------------------------------------------------------------------
     7. One-Click Copy Email Button
     ------------------------------------------------------------------------ */
  const copyEmailBtn = document.getElementById("copy-email-btn");
  const copyFeedback = document.getElementById("copy-feedback");
  let copyTimer = null;

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.email || "shahsmit2014@gmail.com";
      let copied = false;

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(email);
          copied = true;
        } catch {
          copied = false;
        }
      }

      if (!copied) {
        const helper = document.createElement("textarea");
        helper.value = email;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        try {
          copied = document.execCommand("copy");
        } catch {
          copied = false;
        }
        document.body.removeChild(helper);
      }

      if (copyFeedback) {
        copyFeedback.textContent = copied ? "Email copied to clipboard." : email;
      }
      copyEmailBtn.textContent = copied ? "Copied" : "Copy Email";

      if (copyTimer !== null) {
        window.clearTimeout(copyTimer);
      }
      copyTimer = window.setTimeout(() => {
        copyEmailBtn.textContent = "Copy Email";
        if (copyFeedback) {
          copyFeedback.textContent = "";
        }
      }, 2400);
    });
  }
})();
