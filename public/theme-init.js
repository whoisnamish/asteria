// Applies the saved appearance before first paint (no flash).
try { var t = localStorage.getItem("asteria-theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch (e) {}
