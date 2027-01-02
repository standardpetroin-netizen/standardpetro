/* Standard Petro — client project page
 *
 * Reads /project/<token>, asks for the visitor's email, and asks projectApi what that
 * email may see. Materials and worker names are only ever rendered when the backend
 * says the email is verified for this project; the lock is enforced on the server, not
 * by hiding markup here.
 */
(function () {
  'use strict';

  var API = 'https://superagent-c0b0a9a4.base44.app/functions/projectApi';

  var $ = function (id) { return document.getElementById(id); };

  function tokenFromUrl() {
    var parts = window.location.pathname.split('/').filter(Boolean);
    var i = parts.indexOf('project');
    if (i >= 0 && parts[i + 1]) return decodeURIComponent(parts[i + 1]);
    var q = new URLSearchParams(window.location.search);
    return q.get('t') || q.get('token') || '';
  }

  var TOKEN = tokenFromUrl();
  var STORE = 'spProjectEmail:' + TOKEN;
  var state = { project: null, unlocked: false, checked: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(n) {
    var v = Number(n) || 0;
    if (!v) return '—';
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
    } catch (e) { return '\u20b9' + v.toLocaleString('en-IN'); }
  }

  function qty(n) {
    var v = Number(n) || 0;
    return v ? (Math.round(v * 100) / 100).toLocaleString('en-IN') : '—';
  }

  function shortDate(v) {
    if (!v) return '';
    var d = new Date(v);
    if (isNaN(d)) return '';
    try { return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }

  function statusClass(s) {
    var t = String(s || '').toLowerCase();
    if (/deliver|install|complete|done|received/.test(t)) return 'pj-st ok';
    if (/transit|order|pending|part/.test(t)) return 'pj-st wait';
    return 'pj-st';
  }

  /* ---------- header ---------- */
  function renderHead(p) {
    document.title = (p.title || 'Your project') + ' | Standard Petro India';
    $('pjTitle').textContent = p.title || 'Your project';
    var bits = [p.clientName, p.clientFirm].filter(Boolean).join(', ');
    $('pjSub').textContent = bits
      ? 'Project updates for ' + bits + (p.city ? ', ' + p.city : '') + '. This page is private to you.'
      : 'Project updates from Standard Petro India.';

    var facts = [];
    if (p.oilCompany) facts.push(['Oil company', p.oilCompany]);
    if (p.city) facts.push(['Location', p.city]);
    if (p.status) facts.push(['Stage', p.status]);
    if (p.startDate) facts.push(['Started', shortDate(p.startDate)]);
    if (p.targetDate) facts.push(['Target handover', shortDate(p.targetDate)]);
    if (p.updated) facts.push(['Last updated', shortDate(p.updated)]);
    $('pjFacts').innerHTML = facts.map(function (f) {
      return '<div class="pj-fact"><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></div>';
    }).join('');

    var progress = Math.max(0, Math.min(100, Number(p.progress) || 0));
    $('pjStatusLine').innerHTML =
      '<div class="pj-bar">' +
        '<span class="pj-bar-t">Progress ' + progress + '%</span>' +
        '<span class="pj-bar-track"><span class="pj-bar-fill" style="width:' + progress + '%"></span></span>' +
        (p.status ? '<span class="pj-chip">' + esc(p.status) + '</span>' : '') +
      '</div>';
  }

  /* ---------- material sheet ---------- */
  function renderMaterials(p) {
    var rows = Array.isArray(p.materials) ? p.materials : [];
    var body = $('pjMatBody');
    var note = $('pjMatNote');
    note.textContent = p.materialsNote || '';

    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="17" class="n">No material lines have been added to this project yet.</td></tr>';
      $('pjMatCount').textContent = '';
      $('pjTotals').innerHTML = '';
      return;
    }

    body.innerHTML = rows.map(function (m, i) {
      var delivered = Number(m.deliveredQty) || 0;
      var ordered = Number(m.qty) || 0;
      var del = ordered ? (qty(delivered) + ' / ' + qty(ordered)) : (delivered ? qty(delivered) : '—');
      return '<tr>' +
        '<td class="n">' + (i + 1) + '</td>' +
        '<td>' + esc(m.category || '—') + '</td>' +
        '<td><b>' + esc(m.item || '—') + '</b></td>' +
        '<td>' + esc(m.brand || '—') + '</td>' +
        '<td>' + esc(m.spec || '—') + '</td>' +
        '<td>' + esc(m.size || '—') + '</td>' +
        '<td class="r">' + qty(m.qty) + '</td>' +
        '<td>' + esc(m.unit || '') + '</td>' +
        '<td class="r">' + money(m.rate) + '</td>' +
        '<td class="r">' + money(m.amount) + '</td>' +
        '<td class="r">' + del + '</td>' +
        '<td>' + esc(m.supplier || '—') + '</td>' +
        '<td>' + esc(m.billNo || '—') + '</td>' +
        '<td>' + esc(shortDate(m.orderDate) || '—') + '</td>' +
        '<td>' + esc(shortDate(m.deliveryDate) || '—') + '</td>' +
        '<td><span class="' + statusClass(m.status) + '">' + esc(m.status || '—') + '</span></td>' +
        '<td>' + esc(m.remark || '') + '</td>' +
      '</tr>';
    }).join('');

    var total = rows.reduce(function (s, m) { return s + (Number(m.amount) || 0); }, 0);
    var delivered = rows.reduce(function (s, m) { return s + (Number(m.deliveredQty) || 0); }, 0);
    var lines = rows.length;
    var pending = rows.filter(function (m) {
      var st = String(m.status || '').toLowerCase();
      return !/deliver|install|complete|done|received/.test(st);
    }).length;

    $('pjMatCount').textContent = lines + (lines === 1 ? ' line item' : ' line items');
    $('pjTotals').innerHTML =
      '<div class="pj-total"><b>Line items</b><span>' + lines + '</span></div>' +
      '<div class="pj-total"><b>Material value</b><span>' + money(total) + '</span></div>' +
      '<div class="pj-total"><b>Delivered qty</b><span>' + qty(delivered) + '</span></div>' +
      '<div class="pj-total"><b>Awaiting delivery</b><span>' + pending + ' line' + (pending === 1 ? '' : 's') + '</span></div>';
  }

  /* ---------- crew: names only ---------- */
  function renderWorkers(p) {
    var crew = Array.isArray(p.workers) ? p.workers : [];
    var note = $('pjWorkerNote');
    note.textContent = p.workersNote || '';
    $('pjWorkerCount').textContent = crew.length ? crew.length + (crew.length === 1 ? ' person' : ' people') : '';
    var list = $('pjCrew');
    if (!crew.length) {
      list.innerHTML = '<li style="border:0;padding:0;font-weight:400;color:#505050">The crew list will appear here once the team is assigned.</li>';
      return;
    }
    list.innerHTML = crew.map(function (w) {
      return '<li>' + esc(w.name) + '</li>';
    }).join('');
  }

  /* ---------- render the whole page ---------- */
  function render() {
    var p = state.project;
    if (!p) return;
    renderHead(p);
    $('pjLock').hidden = !!state.unlocked;
    $('pjDetails').hidden = !state.unlocked;

    if (state.unlocked) {
      renderMaterials(p);
      renderWorkers(p);
      return;
    }

    var msg = $('pjEmailMsg');
    if (state.checked) {
      msg.hidden = false;
      msg.textContent = 'This email is not verified for this project yet. Ask us to verify it and try again.';
      msg.className = 'pj-msg pj-msg-err';
    } else {
      msg.hidden = true;
    }
    var input = $('pjEmail');
    var saved = '';
    try { saved = localStorage.getItem(STORE) || ''; } catch (e) { saved = ''; }
    if (saved && !input.value) input.value = saved;
  }

  function showError(text) {
    var el = $('pjErr');
    if (!text) { el.hidden = true; return; }
    el.textContent = text;
    el.hidden = false;
  }

  function load(address) {
    var body = { action: 'view', token: TOKEN };
    if (address) body.email = address;
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) throw new Error((d && d.message) || 'Could not load this project.');
      state.project = d.project;
      state.unlocked = !!d.unlocked;
      state.checked = !!d.checked;
      showError('');
      render();
      return d;
    }).catch(function (e) {
      showError(e.message || 'Could not load this project.');
      if (!state.project) {
        $('pjTitle').textContent = 'Project not available';
        $('pjSub').textContent = 'This link is not valid any more. Call +91 7389654447 and we will send you a fresh one.';
        $('pjLock').hidden = true;
      }
      return null;
    });
  }

  function start() {
    if (!TOKEN) {
      $('pjTitle').textContent = 'Project link missing';
      $('pjSub').textContent = 'Open the link we sent you, or call +91 7389654447.';
      $('pjLock').hidden = true;
      return;
    }

    var saved = '';
    try { saved = localStorage.getItem(STORE) || ''; } catch (e) { saved = ''; }
    load(saved || undefined);

    $('pjEmailForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = $('pjEmail');
      var who = String(input.value || '').trim();
      var msg = $('pjEmailMsg');
      if (!who || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who)) {
        msg.hidden = false;
        msg.className = 'pj-msg pj-msg-err';
        msg.textContent = 'Enter a valid email address.';
        input.focus();
        return;
      }
      var btn = $('pjEmailBtn');
      btn.disabled = true;
      msg.hidden = true;
      load(who).then(function (d) {
        btn.disabled = false;
        if (d && d.unlocked) {
          try { localStorage.setItem(STORE, who); } catch (e) { /* private mode */ }
        }
      });
    });

    var print = $('pjPrint');
    if (print) print.addEventListener('click', function () { window.print(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
