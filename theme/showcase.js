/* Standard Petro — live site stream + project video showcase */
(function () {
  'use strict';

  var API = 'https://superagent-d754d803.base44.app/functions/showcaseApi';
  var EMAIL_KEY = 'spClientEmail';
  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
  var LOCK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 0 1 4 0v2h-4V7Zm3 9.7V18h-2v-1.3a2 2 0 1 1 2 0Z"/></svg>';

  var state = { live: null, videos: [] };
  var livePageBound = false;

  function api(action, body) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action }, body || {}))
    }).then(function (r) { return r.json(); });
  }

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function msg(kind, text) {
    return h('div', 'sp-msg ' + kind, text);
  }

  function fmtDate(v) {
    if (!v) return '';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }

  function embedUrl(id, autoplay, mute) {
    return 'https://www.youtube.com/embed/' + encodeURIComponent(id) +
      '?autoplay=' + (autoplay ? '1' : '0') + (mute ? '&mute=1' : '') +
      '&enablejsapi=1&origin=' + encodeURIComponent(location.origin) +
      '&rel=0&playsinline=1&modestbranding=1';
  }

  function makeIframe(id, title, autoplay, mute) {
    var f = document.createElement('iframe');
    f.src = embedUrl(id, autoplay, mute);
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    f.setAttribute('frameborder', '0');
    f.setAttribute('data-ytid', id);
    f.title = title || 'Project video';
    listenToPlayer(f);
    return f;
  }

  /* Tell the YouTube player we are listening, so it reports state changes (ended etc.). */
  function listenToPlayer(f) {
    function ping() {
      try {
        f.contentWindow.postMessage(JSON.stringify({
          event: 'listening',
          id: 'sp-' + (f.getAttribute('data-ytid') || ''),
          channel: 'widget'
        }), 'https://www.youtube.com');
      } catch (e) { /* ignore */ }
    }
    f.addEventListener('load', function () { ping(); setTimeout(ping, 900); setTimeout(ping, 2600); });
    setTimeout(ping, 900);
    setTimeout(ping, 2600);
  }

  var endedReported = {};
  var refreshAll = null;

  function reportLiveEnded(yid) {
    if (!yid || endedReported[yid]) return;
    endedReported[yid] = true;
    api('reportLiveEnded', { videoId: yid }).then(function (res) {
      if (res && res.success && res.archived && refreshAll) setTimeout(refreshAll, 700);
    }).catch(function () {});
  }

  /* When the embedded YouTube player reports the live stream ended, archive it into the portfolio. */
  window.addEventListener('message', function (e) {
    if (!e.origin || !/^https:\/\/(www\.|m\.)?youtube(-nocookie)?\.com$/.test(e.origin)) return;
    var d = null;
    try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
    if (!d || typeof d !== 'object') return;
    var ended = (d.event === 'onStateChange' && d.info === 0) ||
      (d.event === 'infoDelivery' && d.info && d.info.playerState === 0);
    if (!ended) return;
    if (!state.live) return;
    var yid = null;
    var frames = document.querySelectorAll('iframe[data-ytid]');
    for (var i = 0; i < frames.length; i++) {
      try { if (frames[i].contentWindow === e.source) { yid = frames[i].getAttribute('data-ytid'); break; } } catch (err2) { /* ignore */ }
    }
    if (!yid || yid === state.live.youtubeId) reportLiveEnded(state.live.youtubeId);
  });

  /* ---------- live band (home + portfolio) ---------- */
  function renderLiveHost(host, live) {
    if (!live) { host.hidden = true; host.innerHTML = ''; return; }
    var wrap = h('div', 'ms-wrap');
    var inner = h('div', 'sp-live-in');

    var player = h('div', 'sp-live-player');
    player.appendChild(makeIframe(live.youtubeId, live.title || 'Live from site', true, true));

    var copy = h('div', 'sp-live-copy');
    var top = h('div', 'sp-live-top');
    top.appendChild(h('span', 'sp-live-dot'));
    top.appendChild(h('span', 'sp-live-tag', 'LIVE'));
    copy.appendChild(top);
    copy.appendChild(h('h2', 'sp-live-h', live.title || 'Work in progress at our site'));
    if (live.description) copy.appendChild(h('p', 'sp-live-p', live.description));
    var meta = [];
    if (live.location) meta.push(live.location);
    meta.push('Streaming live from our site right now');
    copy.appendChild(h('p', 'sp-live-meta', meta.join(' \u00b7 ')));
    var actions = h('div', 'sp-live-actions');
    var full = h('a', 'ms-btn', 'Watch full screen');
    full.href = '/live';
    var more = h('a', 'ms-btn-ghost', 'All project videos');
    more.href = '/portfolio#videos';
    actions.appendChild(full);
    actions.appendChild(more);
    copy.appendChild(actions);

    inner.appendChild(player);
    inner.appendChild(copy);
    wrap.appendChild(inner);
    host.innerHTML = '';
    host.appendChild(wrap);
    host.hidden = false;
  }

  /* ---------- portfolio video grid ---------- */
  function videoCard(v) {
    var card = h('article', 'ms-vidcard sp-vid');

    var thumb = h('div', 'sp-vid-thumb');
    thumb.setAttribute('role', 'button');
    thumb.tabIndex = 0;
    thumb.setAttribute('aria-label', 'Play video: ' + (v.title || 'Project video'));
    var img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = '';
    img.src = v.thumbnail || ('https://i.ytimg.com/vi/' + encodeURIComponent(v.youtubeId) + '/hqdefault.jpg');
    img.onerror = function () { this.style.display = 'none'; };
    thumb.appendChild(img);
    var play = h('span', 'sp-vid-play');
    play.innerHTML = PLAY_SVG;
    thumb.appendChild(play);

    function playVideo() {
      var f = makeIframe(v.youtubeId, v.title || 'Project video', true, false);
      thumb.innerHTML = '';
      thumb.appendChild(f);
      thumb.style.cursor = 'default';
      thumb.removeAttribute('role');
      thumb.removeAttribute('tabindex');
      thumb.onclick = null;
    }
    thumb.addEventListener('click', playVideo);
    thumb.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playVideo(); }
    });
    card.appendChild(thumb);

    var meta = h('div', 'sp-vid-meta');
    meta.appendChild(h('h3', 'sp-vid-title', v.title || 'Project video'));
    if (v.description) meta.appendChild(h('p', 'sp-vid-sub', v.description));
    var bits = [];
    if (v.location) bits.push(v.location);
    var dt = fmtDate(v.endedAt || v.archivedAt);
    if (dt) bits.push(dt);
    if (bits.length) meta.appendChild(h('p', 'sp-vid-sub', bits.join(' \u00b7 ')));

    var btn = h('button', 'ms-btn ms-btn-sec sm sp-vid-btn', 'View client & material details');
    btn.type = 'button';
    btn.addEventListener('click', function () { openDetails(v); });
    meta.appendChild(btn);
    card.appendChild(meta);
    return card;
  }

  function renderGrid(host, videos) {
    host.innerHTML = '';
    if (!videos.length) {
      host.appendChild(h('p', 'ms-p', 'Project videos will appear here as site work is completed.'));
      return;
    }
    videos.forEach(function (v) { host.appendChild(videoCard(v)); });
  }

  /* ---------- details modal ---------- */
  var modal = null, modalTitle = null, modalSub = null, modalBody = null, modalLastFocus = null;

  function ensureModal() {
    if (modal) return;
    modal = h('div', 'sp-modal');
    modal.id = 'spModal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'spModalTitle');
    var card = h('div', 'sp-modal-card');
    var x = h('button', 'sp-modal-x', '\u00d7');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', closeModal);
    var eyebrow = h('p', 'sp-modal-eyebrow', 'Project video');
    modalTitle = h('h2', 'sp-modal-title');
    modalTitle.id = 'spModalTitle';
    modalSub = h('p', 'sp-modal-sub');
    modalBody = h('div', 'sp-modal-body');
    card.appendChild(x);
    card.appendChild(eyebrow);
    card.appendChild(modalTitle);
    card.appendChild(modalSub);
    card.appendChild(modalBody);
    modal.appendChild(card);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });
    document.body.appendChild(modal);
  }

  function openModal() {
    ensureModal();
    modalLastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (modalLastFocus && modalLastFocus.focus) modalLastFocus.focus();
  }

  function getSavedEmail() {
    try { return localStorage.getItem(EMAIL_KEY) || ''; } catch (e) { return ''; }
  }
  function saveEmail(e) {
    try { localStorage.setItem(EMAIL_KEY, e); } catch (err) { /* ignore */ }
  }
  function clearEmail() {
    try { localStorage.removeItem(EMAIL_KEY); } catch (e) { /* ignore */ }
  }

  function openDetails(v) {
    ensureModal();
    modalTitle.textContent = v.title || 'Project video';
    var bits = [];
    if (v.location) bits.push(v.location);
    var dt = fmtDate(v.endedAt || v.archivedAt);
    if (dt) bits.push(dt);
    modalSub.textContent = bits.join(' \u00b7 ');
    modalBody.innerHTML = '';
    modalBody.appendChild(h('p', 'sp-empty', 'Checking access\u2026'));
    openModal();
    var email = getSavedEmail();
    if (!email) { showLock(v, '', 'none'); return; }
    fetchDetails(v, email);
  }

  function fetchDetails(v, email) {
    modalBody.innerHTML = '';
    modalBody.appendChild(h('p', 'sp-empty', 'Checking access\u2026'));
    api('videoDetails', { videoId: v.id, email: email }).then(function (res) {
      if (res && res.success && !res.locked) {
        renderDetails(v, email, res.details || {});
      } else if (res && res.success) {
        showLock(v, email, res.status || 'none');
      } else {
        modalBody.innerHTML = '';
        modalBody.appendChild(msg('err', (res && res.message) || 'Could not load details. Try again.'));
      }
    }).catch(function () {
      modalBody.innerHTML = '';
      modalBody.appendChild(msg('err', 'Could not load details. Check your connection and try again.'));
    });
  }

  function showLock(v, email, status) {
    modalBody.innerHTML = '';
    var lock = h('div', 'sp-lock');
    var ic = h('span', 'sp-lock-ic');
    ic.innerHTML = LOCK_SVG;
    lock.appendChild(ic);
    var txt = h('div');
    txt.appendChild(h('p', 'sp-lock-t', 'Client, material and worker details are private'));
    txt.appendChild(h('p', 'sp-lock-p', 'These details are visible only to client emails verified by the Standard Petro team. Enter your email to view them or to request verification.'));
    lock.appendChild(txt);
    modalBody.appendChild(lock);

    var form = h('form', 'sp-lock-form');
    form.noValidate = true;
    var input = document.createElement('input');
    input.type = 'email';
    input.placeholder = 'you@company.com';
    input.value = email || '';
    input.autocomplete = 'email';
    input.setAttribute('aria-label', 'Your email address');
    var btn = h('button', 'ms-btn', 'View details');
    btn.type = 'submit';
    form.appendChild(input);
    form.appendChild(btn);
    modalBody.appendChild(form);
    var box = h('div');
    modalBody.appendChild(box);

    if (status === 'pending') {
      box.appendChild(msg('info', 'This email is awaiting verification by our team. Once it is verified from the admin panel, the details will unlock here.'));
    } else if (status === 'blocked') {
      box.appendChild(msg('err', 'This email is not authorised to view project details.'));
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var em = input.value.trim().toLowerCase();
      if (!em || em.indexOf('@') < 1) {
        box.innerHTML = '';
        box.appendChild(msg('err', 'Enter a valid email address.'));
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Checking\u2026';
      box.innerHTML = '';
      api('checkAccess', { email: em }).then(function (res) {
        var st = (res && res.status) || 'none';
        if (st === 'verified') { saveEmail(em); fetchDetails(v, em); return; }
        if (st === 'pending') {
          saveEmail(em);
          btn.disabled = false; btn.textContent = 'View details';
          box.appendChild(msg('info', 'This email is awaiting verification by our team. Once it is verified from the admin panel, the details will unlock here.'));
          return;
        }
        if (st === 'blocked') {
          btn.disabled = false; btn.textContent = 'View details';
          box.appendChild(msg('err', 'This email is not authorised to view project details.'));
          return;
        }
        return api('requestAccess', { email: em }).then(function (r2) {
          var s2 = (r2 && r2.status) || 'pending';
          if (s2 === 'verified') { saveEmail(em); fetchDetails(v, em); return; }
          btn.disabled = false; btn.textContent = 'View details';
          if (s2 === 'blocked') {
            box.appendChild(msg('err', 'This email is not authorised to view project details.'));
            return;
          }
          saveEmail(em);
          box.appendChild(msg('ok', 'Access request sent for ' + em + '. Our team will verify your email from the admin panel; once verified, the details will show here.'));
        });
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'View details';
        box.innerHTML = '';
        box.appendChild(msg('err', 'Could not check access. Try again.'));
      });
    });
  }

  function renderDetails(v, email, d) {
    modalBody.innerHTML = '';
    var client = d.client || {};

    // Client details
    var rows = [
      ['Client name', client.name],
      ['Phone', client.phone],
      ['Email', client.email],
      ['City', client.city],
      ['Oil company', client.oilCompany],
      ['Project', client.projectTitle],
      ['Site address', client.siteAddress]
    ].filter(function (r) { return r[1]; });
    modalBody.appendChild(h('h3', 'sp-sec-h', 'Client details'));
    if (rows.length) {
      var dl = h('dl', 'sp-detail-grid');
      rows.forEach(function (r) {
        var kv = h('div', 'sp-detail-kv');
        kv.appendChild(h('dt', null, r[0]));
        kv.appendChild(h('dd', null, r[1]));
        dl.appendChild(kv);
      });
      modalBody.appendChild(dl);
    } else {
      modalBody.appendChild(h('p', 'sp-empty', 'Client details have not been added yet.'));
    }

    // Material details (deep)
    var mats = Array.isArray(d.materials) ? d.materials : [];
    modalBody.appendChild(h('h3', 'sp-sec-h', 'Material details'));
    if (mats.length) {
      var tw = h('div', 'sp-tablewrap');
      var table = h('table', 'sp-mat-table');
      var thead = document.createElement('thead');
      var trh = document.createElement('tr');
      ['Material / item', 'Specification / grade', 'Brand / make', 'Qty', 'Unit', 'Remarks'].forEach(function (t) {
        trh.appendChild(h('th', null, t));
      });
      thead.appendChild(trh);
      table.appendChild(thead);
      var tbody = document.createElement('tbody');
      mats.forEach(function (m) {
        var tr = document.createElement('tr');
        function td(val, cls) { var c = h('td', cls || null, val || '\u2014'); tr.appendChild(c); }
        td(m.name); td(m.specification); td(m.brand);
        td(m.quantity, 'num'); td(m.unit); td(m.remarks);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      tw.appendChild(table);
      modalBody.appendChild(tw);
    }
    if (d.materialNotes) modalBody.appendChild(h('p', 'sp-notes', d.materialNotes));
    if (!mats.length && !d.materialNotes) modalBody.appendChild(h('p', 'sp-empty', 'Material details have not been added yet.'));

    // Material in transit (load -> unload / destination)
    var transit = Array.isArray(d.transit) ? d.transit : [];
    modalBody.appendChild(h('h3', 'sp-sec-h', 'Material in transit (load \u2192 unload)'));
    if (transit.length) {
      var trw = h('div', 'sp-tablewrap');
      var trt = h('table', 'sp-mat-table');
      var trhead = document.createElement('thead');
      var trhr = document.createElement('tr');
      ['Material / item', 'Loaded from', 'Destination (unload)', 'Vehicle no.', 'Transporter / driver', 'Dispatch', 'Expected arrival', 'Status', 'Route / other info'].forEach(function (t) { trhr.appendChild(h('th', null, t)); });
      trhead.appendChild(trhr);
      trt.appendChild(trhead);
      var trbody = document.createElement('tbody');
      transit.forEach(function (t) {
        var tr = document.createElement('tr');
        function td2(val, cls) { tr.appendChild(h('td', cls || null, val || '\u2014')); }
        td2(t.material); td2(t.loadedFrom); td2(t.destination); td2(t.vehicleNumber); td2(t.transporter); td2(t.dispatchDate); td2(t.expectedDate); td2(t.status); td2(t.notes);
        trbody.appendChild(tr);
      });
      trt.appendChild(trbody);
      trw.appendChild(trt);
      modalBody.appendChild(trw);
    }
    if (d.transitNotes) modalBody.appendChild(h('p', 'sp-notes', d.transitNotes));
    if (!transit.length && !d.transitNotes) modalBody.appendChild(h('p', 'sp-empty', 'Material transit details have not been added yet.'));

    // Workers (names only)
    var ws = Array.isArray(d.workers) ? d.workers : [];
    modalBody.appendChild(h('h3', 'sp-sec-h', 'Workers on site'));
    if (ws.length) {
      var ul = h('ul', 'sp-worker-list');
      ws.forEach(function (w) { ul.appendChild(h('li', null, w)); });
      modalBody.appendChild(ul);
    } else {
      modalBody.appendChild(h('p', 'sp-empty', 'Worker names have not been added yet.'));
    }

    var note = h('div', 'sp-verified-note');
    note.appendChild(h('span', null, 'Visible only to verified client emails \u00b7 ' + email));
    var ch = h('button', 'sp-linkbtn', 'Not you? Change email');
    ch.type = 'button';
    ch.addEventListener('click', function () { clearEmail(); showLock(v, '', 'none'); });
    note.appendChild(ch);
    modalBody.appendChild(note);
  }

  /* ---------- dedicated /live page ---------- */
  function updateLivePage(live) {
    var player = document.getElementById('spLivePlayer');
    if (!player) return;
    var off = document.getElementById('spLiveOff');
    var btn = document.getElementById('spFullBtn');
    var title = document.getElementById('spLiveTitle');
    var tag = document.getElementById('spLiveTag');
    var note = document.getElementById('spLiveNote');

    if (!live) {
      player.hidden = true;
      player.innerHTML = '';
      player.removeAttribute('data-vid');
      off.hidden = false;
      btn.hidden = true;
      tag.hidden = true;
      note.hidden = true;
      title.textContent = '';
      return;
    }

    if (player.getAttribute('data-vid') !== live.youtubeId) {
      player.innerHTML = '';
      player.appendChild(makeIframe(live.youtubeId, live.title || 'Live from site', true, false));
      player.setAttribute('data-vid', live.youtubeId);
    }
    title.textContent = live.title || 'Live from site';
    player.hidden = false;
    off.hidden = true;
    btn.hidden = false;
    tag.hidden = false;
    note.hidden = false;

    if (!livePageBound) {
      livePageBound = true;
      function toggleFs() {
        var el = player;
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          return;
        }
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else {
          var f = el.querySelector('iframe');
          if (f && f.requestFullscreen) f.requestFullscreen();
        }
      }
      btn.addEventListener('click', toggleFs);
      function fsChange() {
        var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
        btn.textContent = on ? 'Exit full screen' : 'Full screen';
      }
      document.addEventListener('fullscreenchange', fsChange);
      document.addEventListener('webkitfullscreenchange', fsChange);
    }
  }

  /* ---------- init ---------- */
  function init() {
    var hosts = document.querySelectorAll('[data-sp-live-host]');
    var grid = document.getElementById('spVideoGrid');
    var livePage = document.getElementById('spLivePage');
    if (!hosts.length && !grid && !livePage) return;

    function refresh() {
      api('publicState').then(function (res) {
        if (!res || !res.success) return;
        state.live = res.live || null;
        state.videos = res.videos || [];
        hosts.forEach(function (hst) { renderLiveHost(hst, state.live); });
        if (grid) renderGrid(grid, state.videos);
        if (livePage) updateLivePage(state.live);
      }).catch(function () { /* keep the static fallback */ });
    }

    refreshAll = refresh;
    refresh();
    setInterval(refresh, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
