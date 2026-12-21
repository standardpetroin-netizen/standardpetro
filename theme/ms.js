(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // scroll parallax for the hero collage
  var layers = [].slice.call(document.querySelectorAll('.ms-collage [data-depth]'));
  if (layers.length && !reduce) {
    var ticking = false;
    function move() {
      var y = window.scrollY || window.pageYOffset;
      if (y < 1400) {
        layers.forEach(function (el) {
          var d = parseFloat(el.getAttribute('data-depth')) || 0;
          el.style.transform = 'translate3d(0,' + (y * d).toFixed(1) + 'px,0)';
        });
      }
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(move); }
    }, { passive: true });
    move();
  }

  // play the small clips only while they are on screen
  var clips = [].slice.call(document.querySelectorAll('.ms-clip video'));
  if (clips.length && 'IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { v.play().catch(function () {}); } else { v.pause(); }
      });
    }, { threshold: 0.35 });
    clips.forEach(function (v) { io.observe(v); });
  }
})();
