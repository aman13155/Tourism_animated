/* Register, login, booking and support forms. */
(function () {
  "use strict";

  var PAYMENT_URL = "https://rzp.io/rzp/dzwmGR7Q"; // payment link from the original booking page

  function show(el, text, ok) {
    if (!el) return;
    el.textContent = text;
    el.className = "msg " + (ok ? "ok" : "err");
  }

  /* Wires up a form: validates via the browser, posts JSON, shows the server's message. */
  function wire(formId, msgId, path, collect, onSuccess) {
    var form = document.getElementById(formId);
    if (!form) return;
    var msg = document.getElementById(msgId);
    var btn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (btn) btn.disabled = true;
      show(msg, "Please wait…", true);
      try {
        var r = await KT.post(path, collect(form));
        var text = (r.data && r.data.message) || (r.ok ? "Done!" : "Something went wrong (" + r.status + ").");
        show(msg, text, r.ok);
        if (r.ok) onSuccess(form, r.data);
      } catch (err) {
        show(msg, KT.unreachable, false);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  var val = function (form, name) { return form.elements[name].value; };

  wire("registerForm", "registerMsg", "/register",
    function (f) { return { name: val(f, "name"), email: val(f, "email"), password: val(f, "password") }; },
    function (f) {
      f.reset();
      setTimeout(function () { window.location.href = "login.html"; }, 1200);
    });

  wire("loginForm", "loginMsg", "/login",
    function (f) { return { email: val(f, "email"), password: val(f, "password") }; },
    function (f, data) {
      try {
        localStorage.setItem("userEmail", data.email || val(f, "email"));
        if (data.name) localStorage.setItem("userName", data.name);
      } catch (e) { /* storage blocked */ }
      setTimeout(function () { window.location.href = "index.html"; }, 600);
    });

  wire("supportForm", "statusMsg", "/support",
    function (f) { return { name: val(f, "name"), email: val(f, "email"), service: val(f, "service"), details: val(f, "details") }; },
    function (f) { f.reset(); });

  wire("bookingForm", "bookingMsg", "/booking",
    function (f) { return { name: val(f, "name"), email: val(f, "email"), place: val(f, "place"), date: val(f, "date") }; },
    function (f) {
      f.reset();
      var pay = document.getElementById("payLink");
      if (pay) pay.classList.add("show");
    });

  /* Booking page extras: minimum date = today, pre-fill from login, payment link */
  var booking = document.getElementById("bookingForm");
  if (booking) {
    var d = new Date(), pad = function (n) { return String(n).padStart(2, "0"); };
    booking.elements.date.min = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    try {
      var n = localStorage.getItem("userName"), em = localStorage.getItem("userEmail");
      if (n) booking.elements.name.value = n;
      if (em) booking.elements.email.value = em;
    } catch (e) {}
    var payBtn = document.getElementById("payBtn");
    if (payBtn) payBtn.href = PAYMENT_URL;
    var pre = new URLSearchParams(location.search).get("place");  // e.g. booking.html?place=Hampi
    if (pre) booking.elements.place.value = pre;
  }
})();
