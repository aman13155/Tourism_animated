/* Runs in <head> before first paint so reveal/intro animations don't flash. (External file: the CSP forbids inline scripts.) */
(function () {
  var c = "js";
  try {
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var home = /(^|\/)(index\.html)?$/.test(location.pathname);
    if (!calm && home && !sessionStorage.getItem("kt_intro")) c += " cine-wait";   // cinematic intro plays once per visit
  } catch (e) {}
  document.documentElement.className = c;
  setTimeout(function () { document.documentElement.classList.remove("cine-wait"); }, 5000);  // never leave the page hidden
})();
