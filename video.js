// Video s YouTubea: učita se tek na klik. Bez JavaScripta ostaje obična poveznica.
(function () {
  var link = document.querySelector('.video-open');
  if (!link) return;
  link.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var lang = link.dataset.lang;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + link.dataset.video +
      '?autoplay=1&rel=0&playsinline=1&cc_load_policy=1&cc_lang_pref=' + lang + '&hl=' + lang;
    f.title = link.dataset.title;
    f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    link.replaceWith(f);
    f.focus();
  });
})();
