/* Shared behaviour: mobile nav, login state, scroll reveal, 3D card tilt, footer year. */
(function () {
  "use strict";

  /* Mobile menu */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.addEventListener("click", function (e) {
      if (e.target.closest("a")) { links.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }

  /* Logged-in state: swap Login → Logout, hide Register */
  var email = null;
  try { email = localStorage.getItem("userEmail"); } catch (e) { /* storage blocked */ }
  if (email) {
    var login = document.querySelector('.nav-links a[href="login.html"]');
    var reg = document.querySelector('.nav-links a[href="register.html"]');
    if (login) {
      login.textContent = "Logout";
      login.href = "#";
      login.title = "Signed in as " + email;
      login.classList.remove("active");
      login.addEventListener("click", function (e) {
        e.preventDefault();
        try { localStorage.removeItem("userEmail"); localStorage.removeItem("userName"); } catch (err) {}
        window.location.href = "index.html";
      });
    }
    if (reg && reg.parentElement) reg.parentElement.hidden = true;
  }

  /* Footer year */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* Scroll reveal */
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  /* 3D tilt + moving glare on cards (mouse only). Exposed so dynamically-rendered cards can opt in. */
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function bindTilt(root) {
    if (!fine || reduce) return;
    (root || document).querySelectorAll(".card, .place-card").forEach(function (card) {
      if (card.dataset.tilt) return;
      card.dataset.tilt = "1";
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--ry", ((px - 0.5) * 16).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - py) * 14).toFixed(2) + "deg");
        card.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
        card.classList.add("tilting");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
        card.classList.remove("tilting");
      });
    });
  }
  window.KT_bindTilt = bindTilt;
  bindTilt(document);
})();

/* Accessibility toolbar: text size + high contrast (remembered in localStorage). */
(function () {
  var root = document.documentElement, size = 0, hc = false;
  try { size = parseInt(localStorage.getItem("kt_size") || "0", 10) || 0; hc = localStorage.getItem("kt_hc") === "1"; } catch (e) {}
  function apply() {
    root.classList.remove("txt-s", "txt-l"); if (size < 0) root.classList.add("txt-s"); if (size > 0) root.classList.add("txt-l");
    root.classList.toggle("hc", hc);
    var b = document.getElementById("contrastBtn"); if (b) b.setAttribute("aria-pressed", String(hc));
    document.querySelectorAll(".size-btns button").forEach(function (x) { x.setAttribute("aria-pressed", String(parseInt(x.getAttribute("data-size"), 10) === size)); });
  }
  document.addEventListener("click", function (e) {
    var sb = e.target.closest && e.target.closest(".size-btns button");
    if (sb) { size = parseInt(sb.getAttribute("data-size"), 10); try { localStorage.setItem("kt_size", size); } catch (x) {} apply(); }
    if (e.target.id === "contrastBtn") { hc = !hc; try { localStorage.setItem("kt_hc", hc ? "1" : "0"); } catch (x) {} apply(); }
  });
  apply();
})();
