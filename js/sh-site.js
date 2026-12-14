/* SludgeHammer site header: keeps ?brand=... on the links between the two calculators, so testing
   on this computer (http://localhost:8765/?brand=sludgehammer) stays on the SludgeHammer brand. */
(function () {
  if (!location.search) return;
  document.querySelectorAll('a[data-keep-query]').forEach(a => { a.href = a.getAttribute('href') + location.search; });
})();
