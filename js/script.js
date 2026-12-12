/* ==========================================================================
   CDM OneServe — Site Behaviour
   Lightweight vanilla JS: config injection, nav, reveal animations,
   installation tabs, FAQ accordion, back-to-top.
   ========================================================================== */

(function () {
  "use strict";

  var cfg = window.ONESERVE_CONFIG || {};
  var app = cfg.app || {};
  var APP_URL = app.url || "#";
  var prefersReduced = window.matchMedia("(prefers-reduce-motion: reduce)").matches;

  /* ------------------------------------------------------------------
     1. Apply centralized configuration to the DOM
     ------------------------------------------------------------------ */

  // "Open OneServe" buttons -> live application URL
  document.querySelectorAll("[data-open-app]").forEach(function (el) {
    if (app.url) el.setAttribute("href", app.url);
  });

  // Per-service links
  var services = cfg.services || [];
  document.querySelectorAll("[data-service]").forEach(function (el) {
    var id = el.getAttribute("data-service");
    var svc = services.filter(function (s) { return s.id === id; })[0];
    var url = (svc && svc.url) || APP_URL;
    el.setAttribute("href", url);
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener");
    // Optional status label for services not yet fully connected
    if (svc && svc.status && svc.status !== "available") {
      var badge = document.createElement("span");
      badge.className = "service-status status-" + svc.status;
      badge.textContent = svc.status === "beta" ? "Beta" : "Coming Soon";
      el.appendChild(document.createTextNode(" "));
      el.parentNode.insertBefore(badge, el.nextSibling);
    }
  });

  // Text values from config
  var contact = cfg.contact || {};
  var copyrightLine = document.querySelector('[data-config-text="copyrightLine"]');
  if (copyrightLine) {
    var start = (cfg.misc && cfg.misc.copyrightStartYear) || new Date().getFullYear();
    var now = new Date().getFullYear();
    copyrightLine.textContent = start === now ? String(now) : start + "–" + now;
  }
  var footerContact = document.querySelector('[data-config-text="contact.line"]');
  if (footerContact) {
    var line = contact.email || contact.phone || contact.office;
    footerContact.textContent = line ? line : "";
    if (!line) footerContact.style.display = "none";
  }
  var instName = document.querySelectorAll('[data-config-text="institution.name"]');
  if (cfg.institution && cfg.institution.name) {
    instName.forEach(function (el) { el.textContent = cfg.institution.name; });
  }

  // Open Graph url (current page)
  var ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", window.location.href);

  /* ------------------------------------------------------------------
     2. Sticky header + back-to-top visibility
     ------------------------------------------------------------------ */
  var header = document.getElementById("header");
  var backToTop = document.getElementById("backToTop");

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("scrolled", y > 24);
    if (backToTop) backToTop.classList.toggle("show", y > 500);
  }
  var scrollTick = false;
  window.addEventListener("scroll", function () {
    if (scrollTick) return;
    scrollTick = true;
    window.requestAnimationFrame(function () { onScroll(); scrollTick = false; });
  }, { passive: true });
  onScroll();

  if (backToTop) {
    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
    });
  }

  /* ------------------------------------------------------------------
     3. Mobile menu
     ------------------------------------------------------------------ */
  var menuToggle = document.getElementById("menuToggle");
  var navLinks = document.getElementById("navLinks");
  if (menuToggle && navLinks) {
    function setMenuOpen(open) {
      navLinks.classList.toggle("active", open);
      menuToggle.setAttribute("aria-expanded", String(open));
    }

    menuToggle.addEventListener("click", function () {
      setMenuOpen(!navLinks.classList.contains("active"));
    });
    navLinks.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        if (navLinks.classList.contains("active") && document.activeElement === a) {
          menuToggle.focus({ preventScroll: true });
        }
        setMenuOpen(false);
      });
    });
    document.addEventListener("click", function (event) {
      if (!menuToggle.contains(event.target) && !navLinks.contains(event.target)) {
        setMenuOpen(false);
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && navLinks.classList.contains("active")) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
    window.matchMedia("(max-width: 992px)").addEventListener("change", function () {
      setMenuOpen(false);
    });
  }

  /* ------------------------------------------------------------------
     4. Hero entrance
     ------------------------------------------------------------------ */
  var hero = document.querySelector(".hero");
  if (hero) {
    requestAnimationFrame(function () { hero.classList.add("ready"); });
  }

  /* ------------------------------------------------------------------
     5. Scroll reveal + active nav (Intersection Observer)
     ------------------------------------------------------------------ */
  var revealEls = document.querySelectorAll("[data-reveal], .steps");

  function revealEl(el) {
    el.classList.add("revealed");
    // trigger connector line fill inside a revealed .steps container
    var steps = el.querySelector ? el.querySelector(".steps") : null;
    if (steps) steps.classList.add("revealed");
    if (el.classList.contains("steps")) el.classList.add("revealed");
  }

  if ("IntersectionObserver" in window && !prefersReduced) {
    var revealObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { revealEl(entry.target); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { revealObs.observe(el); });
  } else {
    revealEls.forEach(revealEl);
  }

  // Active nav link highlighting
  var sections = document.querySelectorAll("main section[id]");
  var navAnchors = document.querySelectorAll(".nav-links a");
  if ("IntersectionObserver" in window) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = entry.target.getAttribute("id");
          navAnchors.forEach(function (a) {
            a.classList.toggle("active", a.getAttribute("href") === "#" + id);
          });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  /* ------------------------------------------------------------------
     5. Update notice alert on page load (shows every day after dismiss)
     ------------------------------------------------------------------ */
  (function () {
    var dismissedAt = null;
    try { dismissedAt = localStorage.getItem("oneserveUpdateDismissedAt"); } catch (e) {}
    if (!dismissedAt) {
      var dismissedCookie = document.cookie.match(/(?:^|; )oneserveUpdateDismissedAt=(\d+)/);
      dismissedAt = dismissedCookie ? dismissedCookie[1] : null;
    }
    var now = Date.now();
    var ONE_DAY = 24 * 60 * 60 * 1000;
    var dismissedTime = dismissedAt ? parseInt(dismissedAt, 10) : 0;
    var dismissedRecently = dismissedTime > 0 && now >= dismissedTime && now - dismissedTime < ONE_DAY;
    function rememberDismissal() {
      var timestamp = String(Date.now());
      try { localStorage.setItem("oneserveUpdateDismissedAt", timestamp); } catch (e) {}
      var domain = location.hostname.endsWith("cdmconnect.online") ? "; Domain=.cdmconnect.online" : "";
      document.cookie = "oneserveUpdateDismissedAt=" + timestamp + "; Max-Age=86400; Path=/; SameSite=Lax; Secure" + domain;
    }

    // Only show if not dismissed within the last 24 hours
    if (!dismissedRecently) {
      // Create custom modal
      var modal = document.createElement("div");
      modal.id = "updateModal";
      modal.style.cssText = "position:fixed;z-index:9999;inset:0;background:rgba(0,0,0,.68);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box";
      var modalContent = document.createElement("div");
      modalContent.style.cssText = "position:relative;box-sizing:border-box;width:min(100%,400px);max-height:calc(100dvh - 32px);overflow:auto;background:#fef3e2;border:1px solid #fdcc8c;border-radius:16px;padding:42px 24px 28px;text-align:center;color:#7c3a0e;box-shadow:0 20px 60px rgba(0,0,0,.28)";
      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Close update alert");
      closeBtn.style.cssText = "position:absolute;top:7px;right:7px;border:0;background:transparent;font:inherit;font-size:28px;width:42px;height:42px;line-height:1;cursor:pointer;color:#7c3a0e;text-align:center;border-radius:50%;touch-action:manipulation";
      closeBtn.textContent = "\u00D7";
      closeBtn.addEventListener("mouseover", function () {
        closeBtn.style.background = "#fdcc8c";
      });
      closeBtn.addEventListener("mouseout", function () {
        closeBtn.style.background = "transparent";
      });
      var icon = document.createElement("span");
      icon.style.cssText = "font-size:2rem;display:block;margin-bottom:15px";
      icon.innerHTML = "🔔";
      var title = document.createElement("h3");
      title.style.cssText = "font:700 1.25rem 'Plus Jakarta Sans',sans-serif;color:#7c3a0e;margin-bottom:10px";
      title.innerHTML = "New updates on the student side!";
      var text = document.createElement("p");
      text.style.cssText = "font-size:.875rem;line-height:1.5;margin:0;color:#9a4710";
      text.innerHTML = "We've refreshed the UI, improved the installation flow, and added a smoother sign-in experience on the portal.";
      var installLink = document.createElement("a");
      installLink.style.cssText = "display:inline-block;margin-top:20px;font:700 .95rem 'Plus Jakarta Sans',sans-serif;color:#106A2E;text-decoration:none";
      installLink.href = "https://portal.cdmconnect.online/pwa-install"
      installLink.innerHTML = "Install CDM OneServe"
      modalContent.appendChild(closeBtn);
      modalContent.appendChild(icon);
      modalContent.appendChild(title);
      modalContent.appendChild(text);
      modalContent.appendChild(installLink);
      modal.appendChild(modalContent)
      document.body.appendChild(modal)
      // Close on close button click - saves to localStorage
      closeBtn.addEventListener("click", function () {
        document.body.removeChild(modal);
        rememberDismissal();
      })
      // Close on outside click - saves to localStorage
      modal.addEventListener("click", function (e) {
        if (e.target === modal) {
          document.body.removeChild(modal);
          rememberDismissal();
        }
      })
      // Show after a short delay
      setTimeout(function () {
        modal.style.display = "flex"
      }, 500);
    }
  })();

  /* ------------------------------------------------------------------
     6. External link safety
     ------------------------------------------------------------------ */
  document.querySelectorAll('a[target="_blank"]').forEach(function (a) {
    if (!a.getAttribute("rel")) a.setAttribute("rel", "noopener");
  });

})();
