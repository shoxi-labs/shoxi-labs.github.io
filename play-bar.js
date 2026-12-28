// Traka s gumbom za Google Play na mobitelu: vidi se kad veliki gumb iz uvoda nije na ekranu
(function () {
  var main = document.getElementById('play-main');
  var bar = document.getElementById('play-bar');
  if (!main || !bar || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (entries) {
    bar.classList.toggle('show', !entries[entries.length - 1].isIntersecting);
  }).observe(main);
})();
