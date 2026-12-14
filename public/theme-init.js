// Applies the appearance before first paint (no flash). "System" still sets data-theme to the
// resolved light or dark, so the liquid glass and dark: styles know which one is showing.
(function () {
  var mq = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var t = "system"; try { t = localStorage.getItem("asteria-theme") || "system"; } catch (e) {}
    document.documentElement.dataset.theme = t === "light" || t === "dark" ? t : mq.matches ? "dark" : "light";
  }
  apply(); mq.addEventListener("change", apply); window.__asteriaTheme = apply;
})();
