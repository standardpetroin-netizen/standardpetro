/* Standard Petro: partner admin */
(function () {
  'use strict';

  var FN = 'https://superagent-2379cc25.base44.app/functions/';
  /* live on the site: own small backend (functions/liveApi.ts), same admin session */
  var LIVE_API = 'https://superagent-c0b0a9a4.base44.app/functions/liveApi';
  var token = localStorage.getItem('adminToken');
  if (!token) { window.location.replace('/admin/login'); return; }

  var $ = function (id) { return document.getElementById(id); };
  var state = { partners: [], credits: [], redemptions: [], leads: [], liveSessions: [] };

  function money(n) {
    var v = Number(n) || 0;
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v); }
    catch (e) { return '\u20b9' + v.toLocaleString('en-IN'); }
  }

  function call(fn, body) {
    return fetch(FN + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ token: token }, body))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) {
        if (d && /authoriz|expired/i.test(d.message || '')) { localStorage.removeItem('adminToken'); window.location.replace('/admin/login'); }
        throw new Error((d && d.message) || 'Request failed');
      }
      return d;
    });
  }

  function admin(action, body) { return call('adminApi', Object.assign({ action: action }, body)); }

  function err(msg) {
    var el = $('loadErr');
    if (!msg) { el.hidden = true; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function date(v) {
    if (!v) return '\u2014';
    var d = new Date(v);
    if (isNaN(d)) return '\u2014';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  function cell(tr, text, cls) {
    var td = document.createElement('td');
    if (cls) td.className = cls;
    td.textContent = text == null || text === '' ? '\u2014' : String(text);
    tr.appendChild(td);
    return td;
  }

  function btn(label, cls, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ms-btn ' + (cls || 'ms-btn-sec') + ' sm';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function empty(tbody, cols, text) {
    tbody.innerHTML = '';
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = cols; td.className = 'pt-empty'; td.textContent = text;
    tr.appendChild(td); tbody.appendChild(tr);
  }

  function renderPartners() {
    var tb = $('partnersBody');
    tb.innerHTML = '';
    if (!state.partners.length) { empty(tb, 7, 'No partners yet.'); return; }
    state.partners.forEach(function (p) {
      var tr = document.createElement('tr');
      cell(tr, p.partnerCode);
      cell(tr, p.name);
      cell(tr, [p.phone, p.email].filter(Boolean).join(' \u00b7 '));
      cell(tr, p.territoryCity || (p.radiusKm ? p.radiusKm + ' km' : ''));
      var st = document.createElement('td');
      var chip = document.createElement('span');
      chip.className = 'pt-chip';
      chip.textContent = p.status;
      st.appendChild(chip); tr.appendChild(st);
      cell(tr, money(p.creditBalance), 'r');
      var ac = document.createElement('td');
      if (p.status !== 'approved') ac.appendChild(btn('Approve', 'ms-btn', function () { setStatus(p, 'approved'); }));
      else ac.appendChild(btn('Block', 'ms-btn-sec', function () { setStatus(p, 'blocked'); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function setStatus(p, status) {
    admin('approvePartner', { partnerId: p.id, status: status }).then(load).catch(function (e) { err(e.message); });
  }

  function renderCreditSelect() {
    var sel = $('creditPartner');
    var keep = sel.value;
    sel.innerHTML = '';
    state.partners.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.partnerCode + ' \u00b7 ' + p.name;
      sel.appendChild(o);
    });
    if (keep) sel.value = keep;
  }

  function renderCredits() {
    var tb = $('creditsBody');
    tb.innerHTML = '';
    if (!state.credits.length) { empty(tb, 5, 'No credit entries yet.'); return; }
    state.credits.slice(0, 40).forEach(function (c) {
      var tr = document.createElement('tr');
      cell(tr, date(c.created_date));
      cell(tr, c.partnerName);
      cell(tr, c.sourceType);
      cell(tr, c.reason);
      cell(tr, (c.kind === 'redeem' ? '-' : '') + money(c.amount), 'r');
      tb.appendChild(tr);
    });
  }

  function renderRedemptions() {
    var tb = $('redemptionsBody');
    tb.innerHTML = '';
    if (!state.redemptions.length) { empty(tb, 7, 'No redemption requests.'); return; }
    state.redemptions.forEach(function (r) {
      var tr = document.createElement('tr');
      cell(tr, date(r.created_date));
      cell(tr, r.partnerName);
      cell(tr, r.mode);
      cell(tr, r.note);
      cell(tr, money(r.amount), 'r');
      cell(tr, r.status);
      var ac = document.createElement('td');
      if (r.status === 'requested') {
        ac.appendChild(btn('Approve', 'ms-btn', function () { decide(r, 'approved'); }));
        ac.appendChild(document.createTextNode(' '));
        ac.appendChild(btn('Reject', 'ms-btn-sec', function () { decide(r, 'rejected'); }));
      } else if (r.status === 'approved') {
        ac.appendChild(btn('Mark paid', 'ms-btn-sec', function () { decide(r, 'paid'); }));
      }
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function decide(r, decision) {
    admin('decideRedemption', { id: r.id, decision: decision }).then(load).catch(function (e) { err(e.message); });
  }

  function renderLeads() {
    var tb = $('leadsBody');
    tb.innerHTML = '';
    if (!state.leads.length) { empty(tb, 7, 'No leads yet.'); return; }
    state.leads.slice(0, 50).forEach(function (l) {
      var tr = document.createElement('tr');
      cell(tr, date(l.created_date));
      cell(tr, l.clientName);
      cell(tr, l.city);
      cell(tr, l.partnerName);
      cell(tr, l.source);
      cell(tr, l.status);
      var ac = document.createElement('td');
      var sel = document.createElement('select');
      sel.className = 'pt-filter';
      var opt0 = document.createElement('option');
      opt0.value = ''; opt0.textContent = 'Choose partner';
      sel.appendChild(opt0);
      state.partners.forEach(function (p) {
        var o = document.createElement('option');
        o.value = p.id; o.textContent = p.name;
        if (p.id === l.partnerId) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () {
        if (!sel.value) return;
        admin('assignLead', { leadId: l.id, partnerId: sel.value }).then(load).catch(function (e) { err(e.message); });
      });
      ac.appendChild(sel);
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function adminLedgerCall() {
    return fetch(FN + 'adminLedger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token })
    }).then(function (r) { return r.json(); });
  }

  function load() {
    err('');
    Promise.all([admin('partners'), adminLedgerCall(), admin('redemptions'), admin('leads')]).then(function (res) {
      state.partners = res[0].data || [];
      state.credits = res[1].data || [];
      state.redemptions = res[2].data || [];
      state.leads = res[3].data || [];
      var counts = res[0].counts || {};
      var waiting = state.redemptions.filter(function (r) { return r.status === 'requested'; }).length;
      $('stTotal').textContent = counts.total || state.partners.length;
      $('stApproved').textContent = counts.approved || 0;
      $('stPending').textContent = (counts.total || 0) - (counts.approved || 0);
      $('stCredit').textContent = money(counts.credit || 0);
      $('stRedeem').textContent = waiting;
      renderPartners();
      renderCreditSelect();
      renderCredits();
      renderRedemptions();
      renderLeads();
    }).catch(function (e) { err(e.message || 'Could not load admin data.'); });
  }

  $('btnAddPartner').addEventListener('click', function () {
    var f = $('addPartnerForm');
    f.hidden = !f.hidden;
  });
  $('btnCancelPartner').addEventListener('click', function () { $('addPartnerForm').hidden = true; });

  $('addPartnerForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, e = $('addPartnerErr');
    e.hidden = true;
    var data = {
      name: (f.elements.namedItem('name') || {}).value ? f.elements.namedItem('name').value.trim() : '',
      phone: f.phone.value.replace(/\D/g, '').slice(-10),
      email: f.email.value.trim(),
      password: f.password.value,
      city: f.territoryCity.value.trim()
    };
    if (!data.name || data.password.length < 8) { e.textContent = 'Name and a password of 8 or more characters are needed.'; e.hidden = false; return; }
    fetch(FN + 'partnerRegister', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) throw new Error((d && d.message) || 'Could not create partner');
      return admin('approvePartner', { partnerId: d.data.id, status: 'approved' });
    }).then(function () {
      f.reset();
      f.hidden = true;
      load();
    }).catch(function (err2) { e.textContent = err2.message; e.hidden = false; });
  });

  $('creditForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, e = $('creditErr');
    e.hidden = true;
    var amount = Number(f.amount.value);
    if (!f.partnerId.value || !amount) { e.textContent = 'Choose a partner and enter an amount.'; e.hidden = false; return; }
    admin('credit', {
      partnerId: f.partnerId.value,
      amount: amount,
      sourceType: f.sourceType.value,
      reason: f.reason.value.trim() || 'Credit released',
      reference: f.reference.value.trim()
    }).then(function () { f.reset(); load(); }).catch(function (err2) { e.textContent = err2.message; e.hidden = false; });
  });

  /* ---------- live on the site ---------- */
  function toast(msg, isErr) {
    var el = document.getElementById('ptToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ptToast';
      el.className = 'pt-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  function liveCall(action, body) {
    return fetch(LIVE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action, token: token }, body || {}))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) {
        if (d && /sign in|authoriz|expired/i.test(d.message || '')) {
          localStorage.removeItem('adminToken');
          window.location.replace('/admin/login');
        }
        throw new Error((d && d.message) || 'Live request failed');
      }
      return d;
    });
  }

  function isoDate(v) {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v + 'T09:00:00+05:30';
    return v;
  }

  function livePayload() {
    var f = $('liveForm');
    var val = function (k) { var el = f.elements.namedItem(k); return el ? String(el.value || '').trim() : ''; };
    return {
      youtubeUrl: val('youtubeUrl'),
      title: val('title'),
      clientName: val('clientName'),
      clientCompany: val('clientCompany'),
      oilCompany: val('oilCompany'),
      city: val('city'),
      projectName: val('projectName'),
      description: val('description'),
      startedAt: isoDate(val('startedAt'))
    };
  }

  function currentLive() {
    var list = state.liveSessions || [];
    for (var i = 0; i < list.length; i++) if (list[i].status === 'live') return list[i];
    return null;
  }

  function renderLive() {
    var list = state.liveSessions || [];
    var live = currentLive();
    var chip = $('liveStateChip');
    if (chip) {
      chip.className = 'pt-chip ' + (live ? 'new' : 'neutral');
      chip.textContent = live ? 'On air' : 'Off air';
    }
    var now = $('liveNow');
    if (now) {
      now.hidden = !live;
      if (live) {
        $('liveNowTitle').textContent = live.title || 'Live from site';
        $('liveNowMeta').textContent = [live.clientName, live.oilCompany, live.city].filter(Boolean).join(' \u00b7 ');
        $('btnEndLive').setAttribute('data-id', live.id);
      } else {
        $('btnEndLive').removeAttribute('data-id');
      }
    }
    var tb = $('liveBody');
    if (!tb) return;
    tb.innerHTML = '';
    if (!list.length) { empty(tb, 5, 'No sessions yet. Paste a YouTube link above and go live.'); return; }
    list.forEach(function (v) {
      var tr = document.createElement('tr');
      cell(tr, date(v.endedAt || v.startedAt));
      cell(tr, v.title || 'Site video');
      cell(tr, [v.clientName, v.city].filter(Boolean).join(' \u00b7 '));
      var st = document.createElement('td');
      var c2 = document.createElement('span');
      c2.className = 'pt-chip ' + (v.status === 'live' ? 'new' : 'completed');
      c2.textContent = v.status === 'live' ? 'Live' : 'In portfolio';
      st.appendChild(c2); tr.appendChild(st);
      var ac = document.createElement('td');
      ac.appendChild(btn('Watch', 'ms-btn-sec', function () { window.open(v.youtubeUrl, '_blank', 'noopener'); }));
      if (v.status === 'live') {
        ac.appendChild(document.createTextNode(' '));
        ac.appendChild(btn('End', 'ms-btn', function () { endLive(v.id); }));
      }
      ac.appendChild(document.createTextNode(' '));
      ac.appendChild(btn('Delete', 'ms-btn-sec', function () { removeLive(v); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function loadLive() {
    return liveCall('adminList').then(function (d) {
      state.liveSessions = d.data || [];
      renderLive();
    }).catch(function (e) {
      state.liveSessions = [];
      renderLive();
      err(e.message || 'Could not load the live sessions.');
    });
  }

  function submitLive(mode) {
    var e = $('liveErr'), f = $('liveForm');
    e.hidden = true;
    var data = livePayload();
    if (!data.youtubeUrl) { e.textContent = 'Paste the YouTube link first.'; e.hidden = false; return; }
    if (mode === 'start' && !data.title) {
      data.title = [data.clientName, data.city].filter(Boolean).join(', ') || 'Live from site';
    }
    var goBtn = $('btnGoLive'), addBtn = $('btnAddVideo');
    goBtn.disabled = true; addBtn.disabled = true;
    liveCall(mode, data).then(function () {
      f.reset();
      return loadLive();
    }).then(function () {
      toast(mode === 'start' ? 'Live on the site now. /live and the home band are updated.' : 'Saved. It is in the portfolio now.');
    }).catch(function (err2) {
      e.textContent = err2.message;
      e.hidden = false;
    }).then(function () {
      goBtn.disabled = false; addBtn.disabled = false;
    });
  }

  function endLive(id) {
    if (!id) return;
    liveCall('end', { id: id }).then(function () {
      return loadLive();
    }).then(function () {
      toast('Off air. The session is in the portfolio with its client details.');
    }).catch(function (e) { err(e.message); });
  }

  function removeLive(v) {
    if (!window.confirm('Delete "' + (v.title || 'site video') + '"? It disappears from /live and the portfolio.')) return;
    liveCall('remove', { id: v.id }).then(loadLive).catch(function (e) { err(e.message); });
  }

  if ($('liveForm')) {
    $('liveForm').addEventListener('submit', function (ev) { ev.preventDefault(); submitLive('start'); });
    $('btnAddVideo').addEventListener('click', function () { submitLive('addVideo'); });
    $('btnEndLive').addEventListener('click', function () {
      var id = this.getAttribute('data-id');
      if (id) endLive(id);
    });
  }

  $('signOut').addEventListener('click', function () {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminData');
    window.location.replace('/admin/login');
  });

  try {
    var a = JSON.parse(localStorage.getItem('adminData') || '{}');
    if (a && a.name) $('adminName').textContent = a.name;
  } catch (e) { /* ignore */ }

  load();
  if ($('liveBody')) loadLive();
})();
