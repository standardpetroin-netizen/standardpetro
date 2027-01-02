/* Standard Petro — live site video
 *
 * One script for three places on the site:
 *   #spLiveStrip   compact "LIVE now" band (home page, portfolio)
 *   #spLiveStage   the player on /live, full screen on demand
 *   #spArchive     past sessions, shown with the client details (portfolio, /live)
 *
 * Data comes from the liveApi backend function (see functions/liveApi.ts). The admin
 * panel is what puts a link on air, so nothing here needs a token.
 */
(function () {
  'use strict';

  var API = 'https://superagent-c0b0a9a4.base44.app/functions/liveApi';
  var POLL_MS = 60000;

  var state = { live: null, videos: [], loaded: false, failed: false };
  var rendered = { liveId: null, stage: false };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function embed(id, opts) {
    var q = 'rel=0&modestbranding=1&playsinline=1&vq=hd1080&iv_load_policy=3';
    if (opts && opts.autoplay) q = 'autoplay=1&' + q;
    if (opts && opts.controls === false) q += '&controls=0&disablekb=1';
    return 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?' + q;
  }

  function watchUrl(v) {
    return v.youtubeUrl || ('https://www.youtube.com/watch?v=' + v.youtubeId);
  }

  function clientLine(v) {
    return [v.clientName, v.clientCompany, v.oilCompany, v.city].filter(Boolean).join(' \u00b7 ');
  }

  function dateText(v) {
    var iso = v.endedAt || v.startedAt;
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try {
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (e) { return ''; }
  }

  function thumb(v) {
    return v.thumbnail || ('https://i.ytimg.com/vi/' + v.youtubeId + '/hqdefault.jpg');
  }

  /* ---------- compact strip ---------- */
  function renderStrip(el) {
    if (!state.live) { el.classList.remove('show'); el.innerHTML = ''; return; }
    var live = state.live;
    el.innerHTML =
      '<div class="ms-wrap sp-strip-in">' +
        '<span class="sp-dot" aria-hidden="true"></span>' +
        '<span class="sp-strip-k">Live now</span>' +
        '<span class="sp-strip-t">' + esc(live.title || 'Work in progress on site') + '</span>' +
        '<span class="sp-strip-m">' + esc(clientLine(live)) + '</span>' +
        '<span class="sp-strip-a">' +
          '<a class="ms-btn sm" href="/live">Watch live</a>' +
          '<a class="ms-btn-ghost" href="' + esc(watchUrl(live)) + '" target="_blank" rel="noopener">YouTube <span aria-hidden="true">\u203a</span></a>' +
        '</span>' +
      '</div>';
    el.classList.add('show');
  }

  /* ---------- the stage on /live ---------- */
  function renderStage(el) {
    var live = state.live;
    if (live) {
      if (rendered.stage && rendered.liveId === live.id) return; /* keep the stream playing */
      el.innerHTML =
        '<div class="sp-stage" id="spStage">' +
          '<div class="sp-stage-frame">' +
            '<span class="sp-badge"><span class="sp-dot" aria-hidden="true"></span>Live</span>' +
            '<iframe src="' + esc(embed(live.youtubeId, { autoplay: true })) + '" title="' + esc(live.title || 'Live from site') +
              '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>' +
          '</div>' +
          '<div class="sp-stage-meta">' +
            '<div>' +
              '<h2>' + esc(live.title || 'Work in progress on site') + '</h2>' +
              '<p>' + esc(clientLine(live) || 'Standard Petro India') + '</p>' +
            '</div>' +
            '<div class="sp-stage-actions">' +
              '<button class="ms-btn sm" type="button" id="spFullBtn">Full screen</button>' +
              '<a class="ms-btn-ghost" href="' + esc(watchUrl(live)) + '" target="_blank" rel="noopener">Open on YouTube <span aria-hidden="true">\u203a</span></a>' +
            '</div>' +
          '</div>' +
        '</div>';
      var btn = $('spFullBtn');
      var stage = $('spStage');
      if (btn && stage) {
        btn.addEventListener('click', function () {
          var box = stage;
          if (box.requestFullscreen) box.requestFullscreen();
          else if (box.webkitRequestFullscreen) box.webkitRequestFullscreen();
        });
      }
      rendered.stage = true;
      rendered.liveId = live.id;
      return;
    }

    /* nothing on air: safe to redraw whenever the data changes */
    var last = state.videos && state.videos[0];
    el.innerHTML =
      '<div class="sp-off">' +
        '<h2>No live work right now</h2>' +
        '<p>When a crew is on a site, the live feed appears here and on the home page. ' +
          (last ? 'Last live session: ' + esc(last.title || 'site video') + (dateText(last) ? ' (' + esc(dateText(last)) + ')' : '') + '.' : '') +
        '</p>' +
        '<div class="ms-cta">' +
          '<a class="ms-btn" href="/quotation">Get a quotation</a>' +
          '<a class="ms-btn-ghost" href="' + (last ? '#spArchive' : '/portfolio') + '">Past site videos <span aria-hidden="true">\u203a</span></a>' +
        '</div>' +
      '</div>';
    rendered.stage = true;
    rendered.liveId = null;
  }

  /* ---------- archive cards ---------- */
  function card(v, i) {
    var meta = [v.projectName, v.oilCompany, v.city].filter(Boolean).join(' \u00b7 ');
    return '<figure class="sp-vid">' +
      '<button class="sp-thumb" type="button" data-sp-video="' + i + '" aria-label="Play ' + esc(v.title || 'site video') + '">' +
        '<img src="' + esc(thumb(v)) + '" alt="" loading="lazy"/>' +
        '<span class="sp-play"><span aria-hidden="true">\u25b6</span></span>' +
      '</button>' +
      '<div class="sp-vid-body">' +
        (v.clientName ? '<p class="sp-vid-k">' + esc(v.clientName) + (v.city ? ' \u00b7 ' + esc(v.city) : '') + '</p>' : '') +
        '<h3 class="sp-vid-t">' + esc(v.title || 'Site video') + '</h3>' +
        (meta ? '<p class="sp-vid-m">' + esc(meta) + '</p>' : '') +
        (v.description ? '<p class="sp-vid-m">' + esc(v.description) + '</p>' : '') +
        '<div class="sp-vid-b">' +
          (dateText(v) ? '<span class="sp-vid-m">' + esc(dateText(v)) + '</span>' : '') +
          '<a class="ms-btn-ghost" href="' + esc(watchUrl(v)) + '" target="_blank" rel="noopener">YouTube <span aria-hidden="true">\u203a</span></a>' +
        '</div>' +
      '</div>' +
    '</figure>';
  }

  function renderArchive(el) {
    if (!el) return;
    if (!state.videos.length) {
      el.innerHTML = state.failed ? '' : '<p class="ms-small" id="spArchiveEmpty">No site videos have been published yet.</p>';
      return;
    }
    el.innerHTML = state.videos.map(card).join('');
    el.querySelectorAll('[data-sp-video]').forEach(function (b) {
      b.addEventListener('click', function () {
        openModal(state.videos[Number(b.getAttribute('data-sp-video'))]);
      });
    });
  }

  /* ---------- modal player ---------- */
  function openModal(v) {
    if (!v) return;
    var box = $('spVideoModal');
    if (!box) {
      box = document.createElement('div');
      box.id = 'spVideoModal';
      box.className = 'sp-modal';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      document.body.appendChild(box);
      box.addEventListener('click', function (ev) {
        if (ev.target === box) closeModal();
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') closeModal();
      });
    }
    box.innerHTML =
      '<div class="sp-modal-box">' +
        '<div class="sp-modal-frame"><iframe src="' + esc(embed(v.youtubeId, { autoplay: true })) + '" title="' +
          esc(v.title || 'Site video') + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>' +
        '<div class="sp-modal-bar">' +
          '<b>' + esc(v.title || 'Site video') + '</b>' +
          '<span>' + esc(clientLine(v)) + '</span>' +
          '<button class="ms-btn sm" type="button" id="spModalClose">Close</button>' +
        '</div>' +
      '</div>';
    box.classList.add('show');
    document.body.classList.add('sp-modal-open');
    var close = $('spModalClose');
    if (close) close.addEventListener('click', closeModal);
    if (close) close.focus();
  }

  function closeModal() {
    var box = $('spVideoModal');
    if (!box) return;
    box.classList.remove('show');
    box.innerHTML = '';
    document.body.classList.remove('sp-modal-open');
  }

  /* ---------- load + render ---------- */
  function renderAll() {
    var strip = $('spLiveStrip');
    if (strip) renderStrip(strip);
    var stage = $('spLiveStage');
    if (stage) renderStage(stage);
    renderArchive($('spArchive'));
    var count = $('spArchiveCount');
    if (count) {
      var n = state.videos.length;
      count.textContent = n ? (n + (n === 1 ? ' video' : ' videos')) : '';
    }
  }

  function load() {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'public' })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.success) {
        state.live = d.live || null;
        state.videos = d.videos || [];
        state.failed = false;
      } else {
        state.failed = true;
      }
      state.loaded = true;
      return state;
    }).catch(function () {
      state.failed = true;
      state.loaded = true;
      return state;
    });
  }

  function start() {
    renderAll();               /* render the "not live" state straight away */
    load().then(renderAll);
    if (!document.getElementById('spLiveStrip') && !document.getElementById('spLiveStage') && !document.getElementById('spArchive')) return;
    setInterval(function () {
      load().then(function () {
        renderAll();
        /* a live feed that just started should be visible, not one click away */
        var strip = $('spLiveStrip');
        if (strip && state.live && document.body.hasAttribute('data-sp-live-alert')) {
          strip.classList.add('show');
        }
      });
    }, POLL_MS);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.SPLive = { load: load, state: state, refresh: function () { return load().then(renderAll); } };
})();
