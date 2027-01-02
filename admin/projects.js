/* Standard Petro admin — client projects
 *
 * One project per client site. The admin fills the deep material list, the worker names
 * (names only) and the emails allowed to see them. The client opens /project/<token>,
 * enters their email, and projectApi decides what they may see.
 */
(function () {
  'use strict';

  var API = 'https://superagent-c0b0a9a4.base44.app/functions/projectApi';
  var token = localStorage.getItem('adminToken');
  if (!token) return; /* admin.js already redirects to the login page */

  var $ = function (id) { return document.getElementById(id); };
  var state = { projects: [], currentId: null, editIndex: -1 };

  function toast(msg, isErr) {
    var el = $('ptToast');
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

  function call(action, body) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action, token: token }, body || {}))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success) {
        if (d && /sign in|authoriz|expired/i.test(d.message || '')) {
          localStorage.removeItem('adminToken');
          window.location.replace('/admin/login');
        }
        throw new Error((d && d.message) || 'Request failed');
      }
      return d;
    });
  }

  function val(f, k) {
    var el = f.elements.namedItem(k);
    return el ? String(el.value || '').trim() : '';
  }

  function money(n) {
    var v = Number(n) || 0;
    if (!v) return '—';
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v); }
    catch (e) { return '\u20b9' + v.toLocaleString('en-IN'); }
  }

  function qty(n) { var v = Number(n) || 0; return v ? (Math.round(v * 100) / 100).toLocaleString('en-IN') : '—'; }

  function shortDate(v) {
    if (!v) return '—';
    var d = new Date(v);
    if (isNaN(d)) return '—';
    try { return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch (e) { return '—'; }
  }

  function current() {
    for (var i = 0; i < state.projects.length; i++) {
      if (state.projects[i].id === state.currentId) return state.projects[i];
    }
    return null;
  }

  function clientUrl(p) {
    return window.location.origin + '/project/' + p.token;
  }

  function empty(tbody, cols, text) {
    tbody.innerHTML = '';
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = cols;
    td.className = 'pt-empty';
    td.textContent = text;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function cell(tr, text, cls) {
    var td = document.createElement('td');
    td.textContent = text == null || text === '' ? '—' : String(text);
    if (cls) td.className = cls;
    tr.appendChild(td);
    return td;
  }

  function btn(label, cls, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ms-btn ' + cls + ' sm';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function verifiedCount(p) {
    return (p.accessEmails || []).filter(function (a) { return a && a.verified === true; }).length;
  }

  /* ---------- project list ---------- */
  function renderList() {
    var tb = $('pjBody');
    if (!state.projects.length) { empty(tb, 6, 'No projects yet. Create one above.'); return; }
    tb.innerHTML = '';
    state.projects.forEach(function (p) {
      var tr = document.createElement('tr');
      var t = document.createElement('td');
      var strong = document.createElement('b');
      strong.textContent = p.title || 'Site project';
      t.appendChild(strong);
      if (p.city || p.oilCompany) {
        var sub = document.createElement('div');
        sub.className = 'pt-hint';
        sub.textContent = [p.oilCompany, p.city].filter(Boolean).join(' \u00b7 ');
        t.appendChild(sub);
      }
      tr.appendChild(t);
      cell(tr, [p.clientName, p.clientFirm].filter(Boolean).join(' \u00b7 '));
      cell(tr, p.status || '—');
      cell(tr, (p.materials || []).length + ' lines');
      cell(tr, verifiedCount(p) + ' verified');
      var ac = document.createElement('td');
      ac.appendChild(btn('Manage', 'ms-btn-sec', function () { openProject(p.id); }));
      ac.appendChild(document.createTextNode(' '));
      ac.appendChild(btn('Open page', 'ms-btn-sec', function () { window.open(clientUrl(p), '_blank', 'noopener'); }));
      ac.appendChild(document.createTextNode(' '));
      ac.appendChild(btn('Delete', 'ms-btn-sec', function () { removeProject(p); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function load(keepOpen) {
    return call('adminList').then(function (d) {
      state.projects = d.data || [];
      renderList();
      if (keepOpen && state.currentId) openProject(state.currentId, true);
      else if (!state.currentId) $('pjManage').hidden = true;
    }).catch(function (e) { toast(e.message, true); });
  }

  /* ---------- one project ---------- */
  function openProject(id, silent) {
    state.currentId = id;
    state.editIndex = -1;
    var p = current();
    if (!p) return;
    $('pjManage').hidden = false;
    $('pjManageTitle').textContent = p.title || 'Site project';
    $('pjManageMeta').textContent = [
      [p.clientName, p.clientFirm].filter(Boolean).join(' \u00b7 '),
      p.status,
      (p.materials || []).length + ' material lines',
      (p.workers || []).length + ' workers',
      verifiedCount(p) + ' verified emails'
    ].filter(Boolean).join('  \u2022  ');
    var link = $('pjOpenLink');
    link.href = clientUrl(p);
    $('pjCopyLink').setAttribute('data-link', clientUrl(p));

    var f = $('pjSettingsForm');
    ['title', 'clientName', 'clientFirm', 'oilCompany', 'city', 'siteAddress', 'status', 'notes'].forEach(function (k) {
      var el = f.elements.namedItem(k);
      if (el) el.value = p[k] || '';
    });
    var prog = f.elements.namedItem('progress');
    if (prog) prog.value = p.progress || 0;
    var sd = f.elements.namedItem('startDate');
    if (sd) sd.value = (p.startDate || '').slice(0, 10);
    var td = f.elements.namedItem('targetDate');
    if (td) td.value = (p.targetDate || '').slice(0, 10);

    renderMaterials(p);
    renderWorkers(p);
    renderEmails(p);
    if (!silent) $('pjManage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderMaterials(p) {
    var rows = p.materials || [];
    var tb = $('pjMatBody');
    if (!rows.length) { empty(tb, 8, 'No material lines yet. Add the first one below.'); return; }
    tb.innerHTML = '';
    rows.forEach(function (m, i) {
      var tr = document.createElement('tr');
      cell(tr, i + 1);
      cell(tr, m.item);
      cell(tr, [m.brand, m.spec, m.size].filter(Boolean).join(' \u00b7 '));
      cell(tr, qty(m.qty) + ' ' + (m.unit || ''), 'r');
      cell(tr, money(m.rate), 'r');
      cell(tr, money(m.amount), 'r');
      var st = document.createElement('td');
      var chip = document.createElement('span');
      chip.className = 'pt-chip';
      chip.textContent = m.status || '—';
      st.appendChild(chip); tr.appendChild(st);
      var ac = document.createElement('td');
      ac.appendChild(btn('Edit', 'ms-btn-sec', function () { editMaterial(i); }));
      ac.appendChild(document.createTextNode(' '));
      ac.appendChild(btn('Delete', 'ms-btn-sec', function () { removeMaterial(i); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function renderWorkers(p) {
    var rows = p.workers || [];
    var tb = $('pjWorkerBody');
    if (!rows.length) { empty(tb, 3, 'No workers added yet.'); return; }
    tb.innerHTML = '';
    rows.forEach(function (w, i) {
      var tr = document.createElement('tr');
      cell(tr, i + 1);
      cell(tr, w.name);
      var ac = document.createElement('td');
      ac.appendChild(btn('Delete', 'ms-btn-sec', function () { removeWorker(i); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  function renderEmails(p) {
    var rows = p.accessEmails || [];
    var tb = $('pjEmailBody');
    if (!rows.length) { empty(tb, 4, 'Nobody can see materials or workers yet. Add the client email below.'); return; }
    tb.innerHTML = '';
    rows.forEach(function (a) {
      var tr = document.createElement('tr');
      cell(tr, a.email);
      cell(tr, a.note || '—');
      var st = document.createElement('td');
      var chip = document.createElement('span');
      chip.className = 'pt-chip ' + (a.verified ? 'new' : 'pending');
      chip.textContent = a.verified ? 'Verified' : 'Not verified';
      st.appendChild(chip);
      if (a.verified && a.verifiedOn) {
        var when = document.createElement('div');
        when.className = 'pt-hint';
        when.textContent = shortDate(a.verifiedOn);
        st.appendChild(when);
      }
      tr.appendChild(st);
      var ac = document.createElement('td');
      ac.appendChild(btn(a.verified ? 'Revoke' : 'Verify', a.verified ? 'ms-btn-sec' : 'ms-btn', function () {
        setVerified(a.email, !a.verified);
      }));
      ac.appendChild(document.createTextNode(' '));
      ac.appendChild(btn('Delete', 'ms-btn-sec', function () { removeEmail(a.email); }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  /* ---------- actions ---------- */
  function removeProject(p) {
    if (!window.confirm('Delete "' + (p.title || 'this project') + '"? The client link stops working.')) return;
    call('remove', { id: p.id }).then(function () {
      if (state.currentId === p.id) { state.currentId = null; $('pjManage').hidden = true; }
      return load();
    }).then(function () { toast('Project deleted.'); }).catch(function (e) { toast(e.message, true); });
  }

  function editMaterial(index) {
    var p = current();
    if (!p || !p.materials[index]) return;
    var m = p.materials[index];
    var f = $('pjMatForm');
    ['category', 'item', 'brand', 'spec', 'size', 'qty', 'unit', 'rate', 'supplier', 'billNo', 'orderDate',
      'deliveryDate', 'deliveredQty', 'location', 'status', 'remark'].forEach(function (k) {
      var el = f.elements.namedItem(k);
      if (el) el.value = m[k] == null ? '' : m[k];
    });
    state.editIndex = index;
    $('pjMatSubmit').textContent = 'Save changes';
    $('pjMatCancel').hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetMaterialForm() {
    $('pjMatForm').reset();
    state.editIndex = -1;
    $('pjMatSubmit').textContent = 'Add material';
    $('pjMatCancel').hidden = true;
  }

  function materialPayload() {
    var f = $('pjMatForm');
    var out = {};
    ['category', 'item', 'brand', 'spec', 'size', 'unit', 'supplier', 'billNo', 'orderDate', 'deliveryDate', 'location', 'status', 'remark'].forEach(function (k) {
      out[k] = val(f, k);
    });
    ['qty', 'rate', 'deliveredQty'].forEach(function (k) {
      var raw = val(f, k);
      out[k] = raw !== '' ? Number(raw) : 0;
    });
    out.amount = Math.round((out.qty || 0) * (out.rate || 0));
    return out;
  }

  function removeMaterial(index) {
    if (!window.confirm('Remove this material line?')) return;
    call('removeMaterial', { id: state.currentId, index: index })
      .then(function () { return load(true); })
      .then(function () { toast('Material line removed.'); })
      .catch(function (e) { toast(e.message, true); });
  }

  function removeWorker(index) {
    if (!window.confirm('Remove this worker?')) return;
    call('removeWorker', { id: state.currentId, index: index })
      .then(function () { return load(true); })
      .then(function () { toast('Worker removed.'); })
      .catch(function (e) { toast(e.message, true); });
  }

  function setVerified(address, verified) {
    call('setEmailVerified', { id: state.currentId, email: address, verified: verified })
      .then(function () { return load(true); })
      .then(function () { toast(verified ? 'Email verified. They can see materials and workers now.' : 'Access revoked.'); })
      .catch(function (e) { toast(e.message, true); });
  }

  function removeEmail(address) {
    if (!window.confirm('Remove ' + address + ' from this project?')) return;
    call('removeEmail', { id: state.currentId, email: address })
      .then(function () { return load(true); })
      .then(function () { toast('Email removed.'); })
      .catch(function (e) { toast(e.message, true); });
  }

  /* ---------- wiring ---------- */
  function start() {
    if (!$('pjBody')) return;
    load();

    $('pjNewToggle').addEventListener('click', function () {
      var f = $('pjCreateForm');
      f.hidden = !f.hidden;
      if (!f.hidden) { var t = f.elements.namedItem('title'); if (t) t.value = ''; }
    });

    $('pjCreateForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      call('create', {
        title: val(f, 'title'),
        clientName: val(f, 'clientName'),
        clientFirm: val(f, 'clientFirm'),
        oilCompany: val(f, 'oilCompany'),
        city: val(f, 'city'),
        siteAddress: val(f, 'siteAddress'),
        status: val(f, 'status'),
        progress: Number(val(f, 'progress')) || 0,
        startDate: val(f, 'startDate') || null,
        targetDate: val(f, 'targetDate') || null,
        notes: val(f, 'notes')
      }).then(function (d) {
        f.reset();
        f.hidden = true;
        return load().then(function () {
          state.currentId = d.data.id;
          openProject(d.data.id, true);
          toast('Project created. Send the client link to your client.');
        });
      }).catch(function (e) { toast(e.message, true); });
    });

    $('pjSettingsForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      call('update', {
        id: state.currentId,
        title: val(f, 'title'),
        clientName: val(f, 'clientName'),
        clientFirm: val(f, 'clientFirm'),
        oilCompany: val(f, 'oilCompany'),
        city: val(f, 'city'),
        siteAddress: val(f, 'siteAddress'),
        status: val(f, 'status'),
        progress: Number(val(f, 'progress')) || 0,
        startDate: val(f, 'startDate') || null,
        targetDate: val(f, 'targetDate') || null,
        notes: val(f, 'notes')
      }).then(function () { return load(true); })
        .then(function () { toast('Project saved.'); })
        .catch(function (e) { toast(e.message, true); });
    });

    $('pjMatForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var payload = materialPayload();
      if (!payload.item) { toast('Material name is required.', true); return; }
      var body = { id: state.currentId, material: payload };
      var action = 'addMaterial';
      if (state.editIndex >= 0) { action = 'updateMaterial'; body.index = state.editIndex; }
      call(action, body).then(function () {
        resetMaterialForm();
        return load(true);
      }).then(function () { toast(state.editIndex >= 0 ? 'Material saved.' : 'Material added.'); })
        .catch(function (e) { toast(e.message, true); });
    });

    $('pjMatCancel').addEventListener('click', resetMaterialForm);

    $('pjWorkerForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var name = val(f, 'name');
      if (!name) return;
      call('addWorker', { id: state.currentId, name: name }).then(function () {
        f.reset();
        return load(true);
      }).then(function () { toast('Worker added.'); })
        .catch(function (e) { toast(e.message, true); });
    });

    function addEmail(verified) {
      var f = $('pjEmailForm');
      var who = val(f, 'email');
      if (!who) { toast('Enter the email first.', true); return; }
      call('addEmail', { id: state.currentId, email: who, note: val(f, 'note'), verified: verified })
        .then(function () {
          f.reset();
          return load(true);
        })
        .then(function () { toast(verified ? 'Email added and verified.' : 'Email added. Verify it to let them in.'); })
        .catch(function (e) { toast(e.message, true); });
    }

    $('pjEmailForm').addEventListener('submit', function (ev) { ev.preventDefault(); addEmail(true); });
    $('pjEmailAddPending').addEventListener('click', function () { addEmail(false); });

    $('pjCopyLink').addEventListener('click', function () {
      var link = this.getAttribute('data-link') || '';
      if (!link) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () { toast('Client link copied.'); })
          .catch(function () { window.prompt('Copy this link', link); });
      } else {
        window.prompt('Copy this link', link);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
