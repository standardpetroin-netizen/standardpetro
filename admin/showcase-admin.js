/* Standard Petro: live stream, project videos and verified clients (admin) */
(function () {
  'use strict';

  var API = 'https://superagent-d754d803.base44.app/functions/showcaseApi';
  var token = localStorage.getItem('adminToken');
  if (!token) return;

  var $ = function (id) { return document.getElementById(id); };
  var state = { videos: [], clients: [] };

  function call(action, body) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action, token: token }, body || {}))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) {
        if (d && /authoriz|expired|sign in/i.test(d.message || '')) {
          localStorage.removeItem('adminToken');
          window.location.replace('/admin/login');
        }
        throw new Error((d && d.message) || 'Request failed');
      }
      return d;
    });
  }

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function fmtDate(v) {
    if (!v) return '\u2014';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '\u2014';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function setErr(id, msg) {
    var el = $(id);
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function chip(text, on) {
    var c = h('span', 'pt-chip', text);
    if (on) c.style.background = '#e81123', c.style.color = '#fff', c.style.borderColor = '#e81123';
    return c;
  }

  /* ---------- live box ---------- */
  function renderLiveBox() {
    var box = $('liveNowBox');
    var live = state.videos.filter(function (v) { return v.status === 'live' && v.isLive !== false; })[0];
    if (!live) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.innerHTML = '';
    box.hidden = false;
    var strong = h('strong', null, 'LIVE NOW: ');
    box.appendChild(strong);
    box.appendChild(document.createTextNode((live.title || 'Live from site') + ' \u00b7 youtube.com/watch?v=' + live.youtubeId + ' \u00b7 started ' + fmtDate(live.startedAt || live.created_date) + ' '));
    var btn = h('button', 'ms-btn ms-btn-sec sm', 'End live & move to portfolio');
    btn.type = 'button';
    btn.style.marginLeft = '8px';
    btn.addEventListener('click', function () {
      if (!window.confirm('End the live stream and move it to Project videos?')) return;
      call('archiveLive', { id: live.id }).then(load).catch(function (e) { setErr('liveErr', e.message); });
    });
    box.appendChild(btn);

    var frame = document.createElement('iframe');
    frame.src = 'https://www.youtube.com/embed/' + live.youtubeId + '?enablejsapi=1&mute=1&origin=' + encodeURIComponent(location.origin) + '&rel=0&playsinline=1';
    frame.setAttribute('data-live-id', live.id);
    frame.setAttribute('data-ytid', live.youtubeId);
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.allowFullscreen = true;
    frame.style.cssText = 'display:block;width:100%;max-width:420px;aspect-ratio:16/9;border:0;border-radius:4px;margin-top:12px;background:#000';
    box.appendChild(frame);
    pingFrame(frame);
  }

  var endedReported = {};
  function pingFrame(f) {
    function ping() {
      try {
        f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'sp-' + (f.getAttribute('data-ytid') || ''), channel: 'widget' }), 'https://www.youtube.com');
      } catch (e) { /* ignore */ }
    }
    f.addEventListener('load', function () { ping(); setTimeout(ping, 900); setTimeout(ping, 2600); });
    setTimeout(ping, 900);
    setTimeout(ping, 2600);
  }

  /* When the preview player reports the stream ended, archive the live video automatically. */
  window.addEventListener('message', function (e) {
    if (!e.origin || !/^https:\/\/(www\.|m\.)?youtube(-nocookie)?\.com$/.test(e.origin)) return;
    var d = null;
    try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
    if (!d || typeof d !== 'object') return;
    var ended = (d.event === 'onStateChange' && d.info === 0) ||
      (d.event === 'infoDelivery' && d.info && d.info.playerState === 0);
    if (!ended) return;
    var live = state.videos.filter(function (v) { return v.status === 'live' && v.isLive !== false; })[0];
    if (!live || endedReported[live.id]) return;
    var frames = document.querySelectorAll('iframe[data-live-id]');
    for (var i = 0; i < frames.length; i++) {
      try {
        if (frames[i].contentWindow === e.source && frames[i].getAttribute('data-live-id') === live.id) {
          endedReported[live.id] = true;
          call('archiveLive', { id: live.id }).then(load).catch(function () {});
          break;
        }
      } catch (err2) { /* ignore */ }
    }
  });

  /* ---------- videos table ---------- */
  function detailsSummary(v) {
    var bits = [];
    if (v.clientName) bits.push('client');
    var m = Array.isArray(v.materials) ? v.materials.length : 0;
    if (m) bits.push(m + ' material' + (m > 1 ? 's' : ''));
    var trn = Array.isArray(v.transit) ? v.transit.length : 0;
    if (trn) bits.push(trn + ' transit row' + (trn > 1 ? 's' : ''));
    var w = Array.isArray(v.workers) ? v.workers.length : 0;
    if (w) bits.push(w + ' worker' + (w > 1 ? 's' : ''));
    if (v.materialNotes) bits.push('notes');
    return bits.length ? bits.join(' \u00b7 ') : 'Not added';
  }

  function renderVideos() {
    var tb = $('videosBody');
    tb.innerHTML = '';
    if (!state.videos.length) {
      var tr0 = h('tr');
      var td0 = h('td', 'pt-empty', 'No videos yet. Go live or add an old video.');
      td0.colSpan = 6;
      tr0.appendChild(td0);
      tb.appendChild(tr0);
      return;
    }
    var list = state.videos.slice().sort(function (a, b) {
      var la = a.status === 'live' ? 1 : 0, lb = b.status === 'live' ? 1 : 0;
      if (la !== lb) return lb - la;
      var da = a.sortDate || a.startedAt || a.created_date || '';
      var db = b.sortDate || b.startedAt || b.created_date || '';
      return String(db).localeCompare(String(da));
    });
    list.forEach(function (v) {
      var tr = h('tr');

      var tdTitle = h('td');
      tdTitle.appendChild(h('strong', null, v.title || 'Untitled'));
      if (v.location) {
        var l = h('div', 'pt-hint', v.location);
        l.style.margin = '2px 0 0';
        tdTitle.appendChild(l);
      }
      tr.appendChild(tdTitle);

      var tdYt = h('td');
      var a = h('a', null, v.youtubeId || '\u2014');
      a.href = 'https://www.youtube.com/watch?v=' + v.youtubeId;
      a.target = '_blank';
      a.rel = 'noopener';
      tdYt.appendChild(a);
      tr.appendChild(tdYt);

      var tdSt = h('td');
      tdSt.appendChild(chip(v.status === 'live' ? 'LIVE' : 'Archived', v.status === 'live'));
      tr.appendChild(tdSt);

      tr.appendChild(h('td', null, fmtDate(v.startedAt || v.archivedAt || v.created_date)));
      tr.appendChild(h('td', null, detailsSummary(v)));

      var tdAc = h('td');
      var bEdit = h('button', 'ms-btn ms-btn-sec sm', 'Details');
      bEdit.type = 'button';
      bEdit.addEventListener('click', function () { openEditor(v); });
      tdAc.appendChild(bEdit);
      tdAc.appendChild(document.createTextNode(' '));
      var bDel = h('button', 'ms-btn ms-btn-sec sm', 'Delete');
      bDel.type = 'button';
      bDel.addEventListener('click', function () {
        if (!window.confirm('Delete "' + (v.title || 'this video') + '"? It will be removed from the portfolio.')) return;
        call('deleteVideo', { id: v.id }).then(load).catch(function (e) { alert(e.message); });
      });
      tdAc.appendChild(bDel);
      tr.appendChild(tdAc);
      tb.appendChild(tr);
    });
  }

  /* ---------- clients table ---------- */
  function renderClients() {
    var tb = $('clientsBody');
    tb.innerHTML = '';
    if (!state.clients.length) {
      var tr0 = h('tr');
      var td0 = h('td', 'pt-empty', 'No client emails yet.');
      td0.colSpan = 6;
      tr0.appendChild(td0);
      tb.appendChild(tr0);
      return;
    }
    var order = { pending: 0, verified: 1, blocked: 2 };
    var list = state.clients.slice().sort(function (a, b) {
      var oa = order[a.status] == null ? 3 : order[a.status];
      var ob = order[b.status] == null ? 3 : order[b.status];
      if (oa !== ob) return oa - ob;
      return String(b.created_date || '').localeCompare(String(a.created_date || ''));
    });
    list.forEach(function (c) {
      var tr = h('tr');
      tr.appendChild(h('td', null, c.email));
      tr.appendChild(h('td', null, c.name || '\u2014'));
      tr.appendChild(h('td', null, c.phone || '\u2014'));
      var tdSt = h('td');
      tdSt.appendChild(chip(c.status || 'pending', c.status === 'verified'));
      tr.appendChild(tdSt);
      tr.appendChild(h('td', null, fmtDate(c.requestedAt || c.created_date)));

      var tdAc = h('td');
      if (c.status !== 'verified') {
        var bv = h('button', 'ms-btn ms-btn sm', 'Verify');
        bv.type = 'button';
        bv.addEventListener('click', function () {
          call('setClientStatus', { id: c.id, status: 'verified' }).then(load).catch(function (e) { setErr('clientErr', e.message); });
        });
        tdAc.appendChild(bv);
        tdAc.appendChild(document.createTextNode(' '));
      }
      if (c.status !== 'blocked') {
        var bb = h('button', 'ms-btn ms-btn-sec sm', 'Block');
        bb.type = 'button';
        bb.addEventListener('click', function () {
          call('setClientStatus', { id: c.id, status: 'blocked' }).then(load).catch(function (e) { setErr('clientErr', e.message); });
        });
        tdAc.appendChild(bb);
        tdAc.appendChild(document.createTextNode(' '));
      }
      var bd = h('button', 'ms-btn ms-btn-sec sm', 'Remove');
      bd.type = 'button';
      bd.addEventListener('click', function () {
        if (!window.confirm('Remove ' + c.email + ' from the client list?')) return;
        call('deleteClient', { id: c.id }).then(load).catch(function (e) { setErr('clientErr', e.message); });
      });
      tdAc.appendChild(bd);
      tr.appendChild(tdAc);
      tb.appendChild(tr);
    });
  }

  function load() {
    return call('adminState').then(function (d) {
      state.videos = d.videos || [];
      state.clients = d.clients || [];
      renderLiveBox();
      renderVideos();
      renderClients();
    }).catch(function (e) {
      setErr('liveErr', e.message);
    });
  }

  /* ---------- live form ---------- */
  $('liveForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    setErr('liveErr', '');
    var fe = f.elements;
    var data = {
      youtubeUrl: fe.youtubeUrl.value.trim(),
      title: fe.title.value.trim(),
      location: fe.location.value.trim(),
      description: fe.description.value.trim()
    };
    if (!data.youtubeUrl) { setErr('liveErr', 'Paste the YouTube live link first.'); return; }
    var btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    call('setLive', data).then(function (d) {
      f.reset();
      btn.disabled = false;
      load();
    }).catch(function (e) {
      btn.disabled = false;
      setErr('liveErr', e.message);
    });
  });

  /* ---------- client form ---------- */
  $('clientForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    setErr('clientErr', '');
    var fe = f.elements;
    var email = fe.email.value.trim();
    if (!email || email.indexOf('@') < 1) { setErr('clientErr', 'Enter a valid client email.'); return; }
    call('verifyEmail', {
      email: email,
      name: fe.name.value.trim(),
      phone: fe.phone.value.trim(),
      note: fe.note.value.trim()
    }).then(function () {
      f.reset();
      load();
    }).catch(function (e) { setErr('clientErr', e.message); });
  });

  /* ---------- video editor modal ---------- */
  var modal = null;

  function field(labelText, inputEl, req) {
    var lab = h('label', 'pt-field');
    lab.appendChild(document.createTextNode(labelText));
    if (req) {
      var r = h('span', 'req', ' *');
      lab.appendChild(r);
    }
    lab.appendChild(inputEl);
    return lab;
  }

  function textInput(name, placeholder, value) {
    var i = document.createElement('input');
    i.name = name;
    if (placeholder) i.placeholder = placeholder;
    if (value != null) i.value = value;
    return i;
  }

  function matRow(m) {
    m = m || {};
    var tr = h('tr');
    function cellInput(ph, val, cls) {
      var td = document.createElement('td');
      var i = document.createElement('input');
      i.type = 'text';
      i.placeholder = ph;
      i.value = val || '';
      if (cls) i.className = cls;
      i.style.width = '100%';
      i.style.padding = '7px 8px';
      i.style.font = 'inherit';
      i.style.fontSize = '13px';
      i.style.border = '1px solid #b3b3b3';
      i.style.borderRadius = '2px';
      td.appendChild(i);
      return td;
    }
    tr.appendChild(cellInput('Material / item', m.name));
    tr.appendChild(cellInput('Specification / grade', m.specification));
    tr.appendChild(cellInput('Brand / make', m.brand));
    tr.appendChild(cellInput('Qty', m.quantity));
    tr.appendChild(cellInput('Unit', m.unit));
    tr.appendChild(cellInput('Remarks', m.remarks));
    var tdX = document.createElement('td');
    var x = h('button', 'ms-btn ms-btn-sec sm', '\u00d7');
    x.type = 'button';
    x.title = 'Remove row';
    x.addEventListener('click', function () { tr.parentNode.removeChild(tr); });
    tdX.appendChild(x);
    tr.appendChild(tdX);
    return tr;
  }

  function transitRow(t) {
    t = t || {};
    var tr = h('tr');
    function cellInput(ph, val, type) {
      var td = document.createElement('td');
      var i = document.createElement('input');
      i.type = type || 'text';
      i.placeholder = ph;
      i.value = val || '';
      i.style.width = '100%';
      i.style.padding = '7px 8px';
      i.style.font = 'inherit';
      i.style.fontSize = '13px';
      i.style.border = '1px solid #b3b3b3';
      i.style.borderRadius = '2px';
      td.appendChild(i);
      return td;
    }
    tr.appendChild(cellInput('Material / item', t.material));
    tr.appendChild(cellInput('Loaded from (pickup)', t.loadedFrom));
    tr.appendChild(cellInput('Destination (unload)', t.destination));
    tr.appendChild(cellInput('Vehicle no.', t.vehicleNumber));
    tr.appendChild(cellInput('Transporter / driver', t.transporter));
    tr.appendChild(cellInput('Dispatch date', t.dispatchDate, 'text'));
    tr.appendChild(cellInput('Expected arrival', t.expectedDate, 'text'));
    tr.appendChild(cellInput('Status (In transit / Reached / Delivered)', t.status));
    tr.appendChild(cellInput('Route / any other info', t.notes));
    var tdX = document.createElement('td');
    var x = h('button', 'ms-btn ms-btn-sec sm', '\u00d7');
    x.type = 'button';
    x.title = 'Remove row';
    x.addEventListener('click', function () { tr.parentNode.removeChild(tr); });
    tdX.appendChild(x);
    tr.appendChild(tdX);
    return tr;
  }

  function closeEditor() {
    if (modal) { modal.hidden = true; document.body.style.overflow = ''; }
  }

  function openEditor(v) {
    var isNew = !v;
    v = v || {};
    if (!modal) {
      modal = h('div', 'sp-modal');
      modal.id = 'spVideoModal';
      modal.hidden = true;
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.addEventListener('click', function (e) { if (e.target === modal) closeEditor(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && !modal.hidden) closeEditor(); });
      document.body.appendChild(modal);
    }
    modal.innerHTML = '';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    var card = h('div', 'sp-modal-card');
    card.style.maxWidth = '980px';
    var xBtn = h('button', 'sp-modal-x', '\u00d7');
    xBtn.type = 'button';
    xBtn.setAttribute('aria-label', 'Close');
    xBtn.addEventListener('click', closeEditor);
    card.appendChild(xBtn);
    card.appendChild(h('p', 'sp-modal-eyebrow', isNew ? 'Add old video' : (v.status === 'live' ? 'Live video details' : 'Project video details')));
    card.appendChild(h('h2', 'sp-modal-title', isNew ? 'Add an old project video' : (v.title || 'Video details')));

    var form = h('form', 'pt-form');
    form.style.marginTop = '16px';
    form.noValidate = true;

    var grid = h('div', 'pt-grid2');
    grid.appendChild(field('YouTube link' + (isNew ? ' *' : ''), textInput('youtubeUrl', 'https://www.youtube.com/watch?v=...', v.youtubeId ? ('https://www.youtube.com/watch?v=' + v.youtubeId) : ''), isNew));
    grid.appendChild(field('Title (public)', textInput('title', 'Canopy work at Indore site', v.title || '')));
    grid.appendChild(field('Location (public)', textInput('location', 'Indore, Madhya Pradesh', v.location || '')));
    grid.appendChild(field('Short description (public)', textInput('description', 'What the work was', v.description || '')));
    form.appendChild(grid);

    form.appendChild(h('h3', 'sp-sec-h', 'Client details'));
    var cgrid = h('div', 'pt-grid2');
    cgrid.appendChild(field('Client name', textInput('clientName', '', v.clientName || '')));
    cgrid.appendChild(field('Phone', textInput('clientPhone', '', v.clientPhone || '')));
    cgrid.appendChild(field('Email', textInput('clientEmail', '', v.clientEmail || '')));
    cgrid.appendChild(field('City', textInput('clientCity', '', v.clientCity || '')));
    cgrid.appendChild(field('Oil company', textInput('oilCompany', 'IOCL / BPCL / HPCL...', v.oilCompany || '')));
    cgrid.appendChild(field('Project title', textInput('projectTitle', '', v.projectTitle || '')));
    form.appendChild(cgrid);
    form.appendChild(field('Site address', textInput('siteAddress', '', v.siteAddress || '')));

    form.appendChild(h('h3', 'sp-sec-h', 'Material details (deep)'));
    var tw = h('div', 'pt-tablewrap');
    var table = h('table', 'pt-table');
    table.style.minWidth = '820px';
    var thead = document.createElement('thead');
    var trh = document.createElement('tr');
    ['Material / item', 'Specification / grade', 'Brand / make', 'Qty', 'Unit', 'Remarks', ''].forEach(function (t) { trh.appendChild(h('th', null, t)); });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    (Array.isArray(v.materials) ? v.materials : []).forEach(function (m) { tbody.appendChild(matRow(m)); });
    table.appendChild(tbody);
    tw.appendChild(table);
    form.appendChild(tw);
    var addRow = h('button', 'ms-btn ms-btn-sec sm', '+ Add material row');
    addRow.type = 'button';
    addRow.style.marginTop = '8px';
    addRow.addEventListener('click', function () { tbody.appendChild(matRow()); });
    form.appendChild(addRow);

    var notes = document.createElement('textarea');
    notes.name = 'materialNotes';
    notes.rows = 5;
    notes.placeholder = 'Deep material notes: steel grade and sections, sheeting and gauge, purlins, gutters, fasteners, paint system, fascia and RVI material, civil items, wastage, etc.';
    notes.value = v.materialNotes || '';
    form.appendChild(field('Material notes (deep details)', notes));

    form.appendChild(h('h3', 'sp-sec-h', 'Material in transit (load \u2192 unload / destination)'));
    var ttw = h('div', 'pt-tablewrap');
    var ttable = h('table', 'pt-table');
    ttable.style.minWidth = '1300px';
    var tthead = document.createElement('thead');
    var ttrh = document.createElement('tr');
    ['Material / item', 'Loaded from (pickup)', 'Destination (unload)', 'Vehicle no.', 'Transporter / driver', 'Dispatch date', 'Expected arrival', 'Status', 'Route / any other info', ''].forEach(function (t) { ttrh.appendChild(h('th', null, t)); });
    tthead.appendChild(ttrh);
    ttable.appendChild(tthead);
    var ttbody = document.createElement('tbody');
    (Array.isArray(v.transit) ? v.transit : []).forEach(function (t) { ttbody.appendChild(transitRow(t)); });
    ttable.appendChild(ttbody);
    ttw.appendChild(ttable);
    form.appendChild(ttw);
    var addTransit = h('button', 'ms-btn ms-btn-sec sm', '+ Add transit row');
    addTransit.type = 'button';
    addTransit.style.marginTop = '8px';
    addTransit.addEventListener('click', function () { ttbody.appendChild(transitRow()); });
    form.appendChild(addTransit);

    var transitNotes = document.createElement('textarea');
    transitNotes.name = 'transitNotes';
    transitNotes.rows = 3;
    transitNotes.placeholder = 'Any other transit info: total trips, freight terms, e-way bill / LR no., halts, unloading contact, remaining quantity to reach site, etc.';
    transitNotes.value = v.transitNotes || '';
    form.appendChild(field('Transit notes (all other info)', transitNotes));

    form.appendChild(h('h3', 'sp-sec-h', 'Workers on site (names only)'));
    var workers = document.createElement('textarea');
    workers.name = 'workers';
    workers.rows = 4;
    workers.placeholder = 'One worker name per line. Do not add phone numbers, wages or any other detail.';
    workers.value = Array.isArray(v.workers) ? v.workers.join('\n') : '';
    form.appendChild(field('Worker names', workers));

    var err = h('p', 'pt-fielderr');
    err.hidden = true;
    form.appendChild(err);

    var actions = h('div', 'pt-actions');
    actions.style.marginTop = '8px';
    var save = h('button', 'ms-btn', isNew ? 'Add video' : 'Save details');
    save.type = 'submit';
    var cancel = h('button', 'ms-btn ms-btn-sec', 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', closeEditor);
    actions.appendChild(save);
    actions.appendChild(cancel);
    form.appendChild(actions);
    card.appendChild(form);
    modal.appendChild(card);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.hidden = true;
      var fm = form.elements;
      var youtubeUrl = fm.youtubeUrl.value.trim();
      if (isNew && !youtubeUrl) { err.textContent = 'Enter the YouTube link.'; err.hidden = false; return; }
      var mats = [];
      [].slice.call(tbody.querySelectorAll('tr')).forEach(function (tr) {
        var ins = tr.querySelectorAll('input');
        var row = {
          name: ins[0].value.trim(), specification: ins[1].value.trim(), brand: ins[2].value.trim(),
          quantity: ins[3].value.trim(), unit: ins[4].value.trim(), remarks: ins[5].value.trim()
        };
        if (row.name || row.specification || row.brand || row.quantity || row.remarks) mats.push(row);
      });
      var transit = [];
      [].slice.call(ttbody.querySelectorAll('tr')).forEach(function (tr) {
        var ins = tr.querySelectorAll('input');
        var row = {
          material: ins[0].value.trim(), loadedFrom: ins[1].value.trim(), destination: ins[2].value.trim(),
          vehicleNumber: ins[3].value.trim(), transporter: ins[4].value.trim(), dispatchDate: ins[5].value.trim(),
          expectedDate: ins[6].value.trim(), status: ins[7].value.trim(), notes: ins[8].value.trim()
        };
        if (row.material || row.loadedFrom || row.destination || row.vehicleNumber || row.transporter || row.notes) transit.push(row);
      });
      var payload = {
        title: fm.title.value.trim(),
        location: fm.location.value.trim(),
        description: fm.description.value.trim(),
        clientName: fm.clientName.value.trim(),
        clientPhone: fm.clientPhone.value.trim(),
        clientEmail: fm.clientEmail.value.trim(),
        clientCity: fm.clientCity.value.trim(),
        oilCompany: fm.oilCompany.value.trim(),
        projectTitle: fm.projectTitle.value.trim(),
        siteAddress: fm.siteAddress.value.trim(),
        materials: mats,
        materialNotes: notes.value.trim(),
        transit: transit,
        transitNotes: transitNotes.value.trim(),
        workers: workers.value.split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean)
      };
      if (youtubeUrl) payload.youtubeUrl = youtubeUrl;
      save.disabled = true;
      var p = isNew ? call('addVideo', payload) : call('updateVideo', Object.assign({ id: v.id }, payload));
      p.then(function () {
        save.disabled = false;
        closeEditor();
        load();
      }).catch(function (e2) {
        save.disabled = false;
        err.textContent = e2.message;
        err.hidden = false;
      });
    });
  }

  $('btnAddVideo').addEventListener('click', function () { openEditor(null); });

  load();
})();
