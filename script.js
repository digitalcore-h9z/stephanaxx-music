/* ==========================================================
   Lenis (smooth scroll) + GSAP ScrollTrigger animations
   - Respecta prefers-reduced-motion
   - Buton de accesibilitate pentru dezactivare (salvat in localStorage)
   ========================================================== */
(() => {
  "use strict";

  // Protectie: daca fisierul e inclus de doua ori, a doua rulare se opreste.
  if (window.__motionInitialized) return;
  window.__motionInitialized = true;

  const STORAGE_KEY = "motion-disabled";
  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  let toggle = null;
  let toggleState = null;

  // Daca librariile nu s-au incarcat (CDN picat), site-ul ramane functional, fara animatii.
  if (!window.gsap || !window.ScrollTrigger || !window.Lenis) {
    console.warn("GSAP / ScrollTrigger / Lenis nu s-au incarcat.");
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  let tickerFn = null;
  let ctx = null;

  /* ---------- Preferinta utilizatorului ---------- */
  const readStored = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  };

  const writeStored = (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      /* ignorat: modul privat / storage blocat */
    }
  };

  // Alegerea explicita a utilizatorului bate setarea sistemului.
  const isMotionDisabled = () => {
    const stored = readStored();
    if (stored !== null) return stored === "true";
    return reducedMotionQuery.matches;
  };

  /* ---------- Anchor links cu Lenis ---------- */
  const onAnchorClick = (event) => {
    if (!lenis) return; // fara Lenis, browserul face scroll nativ

    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute("href");
    event.preventDefault();

    if (hash === "#") {
      lenis.scrollTo(0);
      return;
    }

    const target = document.querySelector(hash);
    if (!target) return;

    lenis.scrollTo(target);
    history.pushState(null, "", hash);
  };

  document.addEventListener("click", onAnchorClick);

  /* ---------- Animatii ---------- */
  const reveal = (targets, trigger, x, extra = {}) =>
    gsap.from(targets, {
      autoAlpha: 0,
      x,
      duration: 1,
      ease: "power3.out",
      scrollTrigger: {
        trigger,
        start: "top 85%",
        once: true,
      },
      ...extra,
    });

  const buildAnimations = () => {
    // Animam wrapper-ele, NU ancorele: butoanele au hover cu transform in CSS
    // si GSAP ar suprascrie transform-ul inline.

    // Hero: descriere din stanga, butoane din dreapta
    reveal(".desc", ".bottom-hero", -80);
    reveal(".cta-btns", ".bottom-hero", 80, { delay: 0.15 });

    // About: imagine din stanga, card cu descriere din dreapta
    reveal(".about-img", ".about-wrapper", -80);
    reveal(".card-about", ".about-wrapper", 80, { delay: 0.15 });

    // Music: fiecare iframe din stanga, declansat individual
    gsap.utils.toArray(".music-wrapper iframe").forEach((frame) => {
      reveal(frame, frame, -80);
    });
  };

  /* ---------- Enable / Disable ---------- */
  const enableMotion = () => {
    if (lenis) return;

    lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);

    tickerFn = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    ctx = gsap.context(buildAnimations);
    ScrollTrigger.refresh();
  };

  const disableMotion = () => {
    if (ctx) {
      ctx.revert(); // opreste animatiile + ScrollTrigger si curata stilurile inline
      ctx = null;
    }
    if (tickerFn) {
      gsap.ticker.remove(tickerFn);
      tickerFn = null;
    }
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
  };

  const updateToggle = (enabled) => {
    if (!toggle) return;
    toggle.setAttribute("aria-checked", String(enabled));
    if (toggleState) toggleState.textContent = enabled ? "On" : "Off";
  };

  const apply = () => {
    const enabled = !isMotionDisabled();
    if (enabled) enableMotion();
    else disableMotion();
    updateToggle(enabled);
  };

  const init = () => {
    toggle = document.getElementById("motion-toggle");
    toggleState = toggle ? toggle.querySelector(".motion-toggle-state") : null;

    if (toggle) {
      toggle.addEventListener("click", () => {
        // currentlyEnabled = starea reala (daca Lenis ruleaza), nu atributul din HTML
        const currentlyEnabled = lenis !== null;
        writeStored(currentlyEnabled); // true = dezactivat
        apply();
      });
    } else {
      console.warn("Butonul #motion-toggle nu a fost gasit in HTML.");
    }

    // Daca utilizatorul nu a ales explicit, urmarim setarile sistemului.
    reducedMotionQuery.addEventListener("change", () => {
      if (readStored() === null) apply();
    });

    apply();

    // Imaginile/iframe-urile pot schimba layout-ul dupa incarcare
    window.addEventListener("load", () => ScrollTrigger.refresh());
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

// Validate form script

(() => {
  "use strict";

  if (window.__formValidationInitialized) return;
  window.__formValidationInitialized = true;

  const form = document.querySelector(".contact-wrapper form");
  if (!form) return;

  const fields = Array.from(form.querySelectorAll("input, select, textarea"));

  const setError = (field, message) => {
    const error = document.getElementById(`${field.id}-error`);
    if (error) error.textContent = message;
    field.setAttribute("aria-invalid", "true");
  };

  const clearError = (field) => {
    const error = document.getElementById(`${field.id}-error`);
    if (error) error.textContent = "";
    field.removeAttribute("aria-invalid");
  };

  const validateField = (field) => {
    const isEmpty = field.value.trim() === "";

    if (!isEmpty && field.checkValidity()) {
      clearError(field);
      return true;
    }

    const message = isEmpty
      ? field.dataset.error || "Please complete this field."
      : field.validity.typeMismatch
        ? "Please enter a valid email address."
        : field.dataset.error || "Please complete this field.";
    setError(field, message);
    return false;
  };

  form.addEventListener("submit", (event) => {
    const invalidFields = fields.filter((field) => !validateField(field));

    if (invalidFields.length > 0) {
      event.preventDefault();
      invalidFields[0].focus();
    }
  });

  fields.forEach((field) => {
    const revalidate = () => {
      if (field.getAttribute("aria-invalid") === "true") validateField(field);
    };
    field.addEventListener("input", revalidate);
    field.addEventListener("change", revalidate);
  });
})();
