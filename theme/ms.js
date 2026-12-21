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

/* click to play / pause the controls-free YouTube embeds */
(function(){
  var frames = document.querySelectorAll('.ms-yt-frame iframe, .ms-yt-block iframe');
  frames.forEach(function(f){
    var wrap = f.closest('.ms-yt-frame') || f.closest('.ms-yt-block');
    if(!wrap) return;
    var playing = false;
    wrap.classList.add('is-paused');
    var badge = document.createElement('button');
    badge.className = 'ms-yt-play';
    badge.type = 'button';
    badge.setAttribute('aria-label','Play video');
    badge.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
    wrap.appendChild(badge);
    function send(func){
      try{ f.contentWindow.postMessage(JSON.stringify({event:'command',func:func,args:[]}),'https://www.youtube.com'); }catch(e){}
    }
    function toggle(e){
      if(e) e.preventDefault();
      playing = !playing;
      send(playing ? 'playVideo' : 'pauseVideo');
      wrap.classList.toggle('is-paused', !playing);
      badge.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
      badge.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
    }
    badge.addEventListener('click', toggle);
  });
})();
