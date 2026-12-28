/* Standard Petro — Partner dashboard */
(function () {
  'use strict';

  if (!window.PT.requireAuth()) return;
  var PT = window.PT;

  var leads = [];
  var filter = 'all';
  var notifs = [];
  var currentReportLead = null;

  var $ = function (id) { return document.getElementById(id); };
  var dashLoading = $('dashLoading');
  var dashBody = $('dashBody');
  var loadErr = $('loadErr');
  var leadsBody = $('leadsBody');
  var filtersEl = $('filters');

  var FILTERS = ['all', 'New', 'Pending', 'In Progress', 'Processing', 'Completed'];
  var credits = [], redemptions = [], creditSummary = {};

  /* ---------- load ---------- */
  function load() {
    loadErr.hidden = true;
    dashLoading.hidden = false;
    dashLoading.innerHTML = '<span class="pt-spin dark"></span>Loading your dashboard…';
    dashBody.hidden = true;

    PT.apiJson('/leads/my-leads').then(function (r) {
      leads = (r && r.success && Array.isArray(r.data)) ? r.data : [];
      dashLoading.hidden = true;
      dashBody.hidden = false;
      renderAll();
    }).catch(function (e) {
      if (e && e.status === 401) return;
      dashLoading.hidden = true;
      loadErr.hidden = false;
      loadErr.innerHTML = '';
      var span = document.createElement('span');
      span.textContent = (e && e.message) || 'Could not load your leads.';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ms-btn ms-btn-sec sm';
      btn.style.marginLeft = '12px';
      btn.textContent = 'Try again';
      btn.addEventListener('click', load);
      loadErr.appendChild(span);
      loadErr.appendChild(btn);
    });

    PT.apiJson('/notifications').then(function (r) {
      notifs = (r && r.success && Array.isArray(r.data)) ? r.data : [];
      renderNotifs();
    }).catch(function () { renderNotifs(); });

    loadCredits();
  }

  /* ---------- credits & redemption ---------- */
  function loadCredits() {
    PT.apiJson('/credits').then(function (r) {
      creditSummary = (r && r.summary) || {};
      credits = (r && Array.isArray(r.data)) ? r.data : [];
      renderCredits();
    }).catch(function () { renderCredits(); });

    PT.apiJson('/redemptions').then(function (r) {
      redemptions = (r && Array.isArray(r.data)) ? r.data : [];
      renderRedeems();
    }).catch(function () { renderRedeems(); });
  }

  function money(n) { return PT.money ? PT.money(n) : '\u20b9' + (Number(n) || 0).toLocaleString('en-IN'); }

  function row(tbody, cols, text) {
    tbody.innerHTML = '';
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = cols; td.className = 'pt-empty'; td.textContent = text;
    tr.appendChild(td); tbody.appendChild(tr);
  }

  function cell(tr, text, cls) {
    var td = document.createElement('td');
    if (cls) td.className = cls;
    td.textContent = text == null || text === '' ? '\u2014' : String(text);
    tr.appendChild(td);
  }

  function shortDate(v) {
    var d = new Date(v);
    if (isNaN(d)) return '\u2014';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  function renderCredits() {
    var tb = $('creditBody');
    if (!tb) return;
    $('crBalance').textContent = money(creditSummary.balance || 0);
    $('crEarned').textContent = money(creditSummary.earned || 0);
    $('crRedeemed').textContent = money(creditSummary.redeemed || 0);
    $('stEarn').textContent = money(creditSummary.earned || 0);
    tb.innerHTML = '';
    if (!credits.length) { row(tb, 4, 'No credit entries yet.'); return; }
    credits.slice(0, 20).forEach(function (c) {
      var tr = document.createElement('tr');
      cell(tr, shortDate(c.created_date));
      cell(tr, c.sourceType || c.kind);
      cell(tr, c.reason);
      cell(tr, (c.kind === 'redeem' ? '-' : '') + money(c.amount), 'r');
      tb.appendChild(tr);
    });
  }

  function renderRedeems() {
    var tb = $('redeemBody');
    if (!tb) return;
    tb.innerHTML = '';
    if (!redemptions.length) { row(tb, 4, 'No redemption requests yet.'); return; }
    redemptions.forEach(function (r) {
      var tr = document.createElement('tr');
      cell(tr, shortDate(r.created_date));
      cell(tr, r.mode);
      cell(tr, money(r.amount), 'r');
      cell(tr, r.status);
      tb.appendChild(tr);
    });
  }

  /* ---------- render ---------- */
  function renderAll() {
    renderStats();
    renderFilters();
    renderTable();
  }

  function renderStats() {
    var pending = leads.filter(function (l) { return l.status === 'Pending' || l.status === 'New'; }).length;
    var progress = leads.filter(function (l) { return l.status === 'In Progress' || l.status === 'Processing'; }).length;
    var completed = leads.filter(function (l) { return l.status === 'Completed'; }).length;
    var earnings = leads.reduce(function (sum, l) { return sum + (Number(l.commission_amount) || 0); }, 0);
    $('stTotal').textContent = String(leads.length);
    $('stPending').textContent = String(pending);
    $('stProgress').textContent = String(progress);
    $('stCompleted').textContent = String(completed);
    $('stEarn').textContent = PT.money(earnings);
  }

  function countFor(f) {
    if (f === 'all') return leads.length;
    return leads.filter(function (l) { return l.status === f; }).length;
  }

  function renderFilters() {
    filtersEl.querySelectorAll('.pt-filter').forEach(function (btn) {
      var f = btn.getAttribute('data-filter');
      btn.classList.toggle('on', f === filter);
      btn.setAttribute('aria-selected', f === filter ? 'true' : 'false');
      var n = btn.querySelector('.n');
      if (n) n.textContent = String(countFor(f));
    });
  }

  function reportDone(l) {
    var r = l.side_visit_report;
    return !!(r && (r.submittedAt || (r.description && String(r.description).trim())));
  }

  function renderTable() {
    var list = leads.filter(function (l) { return filter === 'all' ? true : l.status === filter; });
    leadsBody.innerHTML = '';

    if (!list.length) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'pt-empty';
      if (filter === 'all') {
        td.innerHTML = '<b>No leads yet</b>Create a new lead or wait for leads to be assigned to you.';
      } else {
        td.textContent = 'No leads with status “' + filter + '”.';
      }
      tr.appendChild(td);
      leadsBody.appendChild(tr);
      return;
    }

    list.forEach(function (l) {
      var tr = document.createElement('tr');

      // Client
      var td1 = document.createElement('td');
      var name = document.createElement('div');
      name.className = 'pt-name';
      name.textContent = l.name || '—';
      var phone = document.createElement('div');
      phone.className = 'pt-sub2';
      phone.textContent = l.phone || '';
      td1.appendChild(name);
      if (l.phone) td1.appendChild(phone);
      tr.appendChild(td1);

      // Service & location
      var td2 = document.createElement('td');
      var svc = document.createElement('div');
      svc.textContent = l.service_interested || '—';
      var loc = document.createElement('div');
      loc.className = 'pt-sub2';
      var locText = l.full_address || l.city || l.location || '';
      loc.textContent = locText.length > 64 ? locText.slice(0, 61) + '…' : locText;
      if (locText) loc.title = locText;
      td2.appendChild(svc);
      if (locText) td2.appendChild(loc);
      tr.appendChild(td2);

      // Status
      var td3 = document.createElement('td');
      var chip = document.createElement('span');
      chip.className = 'pt-chip ' + PT.statusClass(l.status);
      chip.textContent = l.status || '—';
      td3.appendChild(chip);
      tr.appendChild(td3);

      // Report
      var td4 = document.createElement('td');
      if (l.is_side_visit) {
        var rc = document.createElement('span');
        rc.className = 'pt-chip ' + (reportDone(l) ? 'completed' : 'pending');
        rc.textContent = reportDone(l) ? 'Submitted' : 'Pending';
        td4.appendChild(rc);
      } else {
        var dash = document.createElement('span');
        dash.className = 'pt-sub2';
        dash.textContent = '—';
        td4.appendChild(dash);
      }
      tr.appendChild(td4);

      // Action
      var td5 = document.createElement('td');
      td5.className = 'r';
      if (l.is_side_visit) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ms-btn ms-btn-sec sm';
        btn.setAttribute('data-report', l._id || '');
        btn.textContent = reportDone(l) ? 'Edit report' : 'Submit report';
        td5.appendChild(btn);
      } else {
        var none = document.createElement('span');
        none.className = 'pt-sub2';
        none.textContent = '—';
        td5.appendChild(none);
      }
      tr.appendChild(td5);

      leadsBody.appendChild(tr);
    });
  }

  function renderNotifs() {
    var dot = $('bellDot');
    var listEl = $('notifList');
    dot.classList.toggle('on', notifs.some(function (n) { return !n.read; }));
    listEl.innerHTML = '';
    if (!notifs.length) {
      var none = document.createElement('div');
      none.className = 'pt-notif-none';
      none.textContent = 'No notifications.';
      listEl.appendChild(none);
      return;
    }
    notifs.slice(0, 12).forEach(function (n) {
      var item = document.createElement('div');
      item.className = 'pt-notif-item' + (n.read ? '' : ' unread');
      var b = document.createElement('b');
      b.textContent = n.title || n.subject || 'Notification';
      item.appendChild(b);
      var body = n.message || n.body || n.text || '';
      if (body) {
        var p = document.createElement('p');
        p.textContent = body;
        item.appendChild(p);
      }
      var when = n.createdAt || n.created_at || n.date || '';
      if (when) {
        var d = new Date(when);
        if (!isNaN(d.getTime())) {
          var time = document.createElement('time');
          time.textContent = d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
          item.appendChild(time);
        }
      }
      listEl.appendChild(item);
    });
  }

  /* ---------- modals ---------- */
  function openModal(id) {
    $(id).classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(id) {
    $(id).classList.remove('open');
    if (!document.querySelector('.pt-modal.open')) document.body.style.overflow = '';
  }
  document.querySelectorAll('.pt-modal').forEach(function (m) {
    m.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-close]')) closeModal(m.id);
    });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      var open = document.querySelector('.pt-modal.open');
      if (open) closeModal(open.id);
      var panel = $('notifPanel');
      if (panel && panel.classList.contains('open')) toggleNotifs(false);
    }
  });

  /* ---------- notifications panel ---------- */
  function toggleNotifs(force) {
    var panel = $('notifPanel');
    var bell = $('bellBtn');
    var open = typeof force === 'boolean' ? force : !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    bell.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  $('bellBtn').addEventListener('click', function (ev) {
    ev.stopPropagation();
    toggleNotifs();
  });
  $('notifPanel').addEventListener('click', function (ev) { ev.stopPropagation(); });
  document.addEventListener('click', function () { toggleNotifs(false); });

  /* ---------- filters ---------- */
  filtersEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.pt-filter');
    if (!btn) return;
    filter = btn.getAttribute('data-filter');
    renderFilters();
    renderTable();
  });

  /* ---------- create new lead ---------- */
  $('btnNewLead').addEventListener('click', function () {
    $('nlErr').hidden = true;
    openModal('newLeadModal');
    setTimeout(function () { $('nlName').focus(); }, 30);
  });

  $('newLeadForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var nlErr = $('nlErr');
    nlErr.hidden = true;

    var body = {
      name: $('nlName').value.trim(),
      email: '',
      phone: $('nlPhone').value.trim(),
      city: $('nlCity').value.trim(),
      pump_name: $('nlPump').value.trim(),
      full_address: $('nlAddress').value.trim(),
      service_interested: $('nlService').value,
      message: $('nlMessage').value.trim()
    };
    if (!body.name || !body.phone || !body.city || !body.service_interested) {
      nlErr.textContent = 'Fill in client name, phone, city and service.';
      nlErr.hidden = false;
      return;
    }

    var btn = $('nlBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="pt-spin"></span>Creating…';

    PT.apiJson('/leads', { method: 'POST', body: body }).then(function (r) {
      if (!r || !r.success) throw new Error((r && r.message) || 'Could not create lead.');
      closeModal('newLeadModal');
      $('newLeadForm').reset();
      PT.toast('Lead created successfully.');
      load();
    }).catch(function (e) {
      if (e && e.status === 401) return;
      nlErr.textContent = (e && e.message) || 'Could not create lead.';
      nlErr.hidden = false;
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'Create lead';
    });
  });

  /* ---------- side visit report ---------- */
  leadsBody.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-report]');
    if (!btn) return;
    var id = btn.getAttribute('data-report');
    var lead = leads.find(function (l) { return l._id === id; });
    if (!lead) return;
    currentReportLead = lead;
    var rep = lead.side_visit_report || {};
    $('rpId').value = lead._id || '';
    $('rpReason').value = rep.reason || '';
    $('rpDescription').value = rep.description || '';
    $('rpStatus').value = 'Completed';
    $('rpErr').hidden = true;

    var sum = $('rpSummary');
    sum.innerHTML = '';
    var b = document.createElement('b');
    b.textContent = lead.name || '—';
    var s = document.createElement('span');
    s.textContent = [lead.service_interested, lead.city || lead.location || '—'].filter(Boolean).join(' • ');
    sum.appendChild(b);
    sum.appendChild(s);

    openModal('reportModal');
    setTimeout(function () { $('rpDescription').focus(); }, 30);
  });

  $('reportForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var rpErr = $('rpErr');
    rpErr.hidden = true;
    var description = $('rpDescription').value;
    if (!description || !description.trim()) {
      rpErr.textContent = 'Visit description is required.';
      rpErr.hidden = false;
      return;
    }
    var id = $('rpId').value || (currentReportLead && currentReportLead._id);
    var body = {
      reason: $('rpReason').value.trim(),
      description: description.trim(),
      status: $('rpStatus').value
    };
    var btn = $('rpBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="pt-spin"></span>Submitting…';

    PT.apiJson('/leads/my-leads/' + encodeURIComponent(id) + '/side-visit-report', { method: 'PUT', body: body }).then(function (r) {
      if (!r || !r.success) throw new Error((r && r.message) || 'Failed to submit visit report');
      closeModal('reportModal');
      currentReportLead = null;
      PT.toast('Side visit report submitted successfully.');
      load();
    }).catch(function (e) {
      if (e && e.status === 401) return;
      rpErr.textContent = (e && e.message) || 'Failed to submit visit report';
      rpErr.hidden = false;
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'Submit report';
    });
  });

  var btnRedeem = $('btnRedeem');
  if (btnRedeem) {
    btnRedeem.addEventListener('click', function () {
      var f = $('redeemForm');
      f.hidden = !f.hidden;
    });
  }

  var redeemForm = $('redeemForm');
  if (redeemForm) {
    redeemForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target, e = $('redeemErr');
      e.hidden = true;
      var amount = Number(f.amount.value);
      if (!amount || amount <= 0) { e.textContent = 'Enter the amount you want to redeem.'; e.hidden = false; return; }
      PT.apiJson('/redemptions/request', {
        method: 'POST',
        body: { amount: amount, mode: f.mode.value, note: f.note.value.trim() }
      }).then(function (r) {
        if (!r || !r.success) throw new Error((r && r.message) || 'Could not send the request');
        f.reset();
        f.hidden = true;
        PT.toast('Redemption request sent to Standard Petro.');
        loadCredits();
      }).catch(function (err2) {
        e.textContent = (err2 && err2.message) || 'Could not send the request';
        e.hidden = false;
      });
    });
  }

  load();
})();
