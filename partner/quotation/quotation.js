/* Standard Petro — Partner quotation wizard */
(function () {
  'use strict';

  if (!window.PT.requireAuth()) return;
  var PT = window.PT;
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULT_RSM = { name: 'Mr RAJ', mobile: '+91 7389654447' };
  var STEPS = 5;
  var SIZES = [
    { label: '10 × 10 m', width: 10, length: 10, area: 100 },
    { label: '10 × 12 m', width: 10, length: 12, area: 120 },
    { label: '10 × 14 m', width: 10, length: 14, area: 140 },
    { label: '12 × 12 m', width: 12, length: 12, area: 144 },
    { label: '12 × 14 m', width: 12, length: 14, area: 168 },
    { label: '12 × 16 m', width: 12, length: 16, area: 192 },
    { label: '12 × 24 m', width: 12, length: 24, area: 288 },
    { label: '12 × 18 m', width: 12, length: 18, area: 216 },
    { label: '14 × 16 m', width: 14, length: 16, area: 224 },
    { label: '14 × 18 m', width: 14, length: 18, area: 252 },
    { label: '14 × 20 m', width: 14, length: 20, area: 280 },
    { label: '16 × 18 m', width: 16, length: 18, area: 288 },
    { label: '16 × 20 m', width: 16, length: 20, area: 320 },
    { label: '18 × 20 m', width: 18, length: 20, area: 360 },
    { label: '18 × 24 m', width: 18, length: 24, area: 432 },
    { label: '20 × 20 m', width: 20, length: 20, area: 400 },
    { label: '20 × 24 m', width: 20, length: 24, area: 480 },
    { label: '20 × 30 m', width: 20, length: 30, area: 600 },
    { label: '24 × 30 m', width: 24, length: 30, area: 720 },
    { label: '25 × 35 m', width: 25, length: 35, area: 875 },
    { label: '30 × 40 m', width: 30, length: 40, area: 1200 },
    { label: '35 × 45 m', width: 35, length: 45, area: 1575 },
    { label: '40 × 50 m', width: 40, length: 50, area: 2000 },
    { label: '15 × 25 m', width: 15, length: 25, area: 375 },
    { label: '18 × 28 m', width: 18, length: 28, area: 504 },
    { label: '22 × 32 m', width: 22, length: 32, area: 704 },
    { label: '28 × 36 m', width: 28, length: 36, area: 1008 }
  ];
  var LOGO_FILES = { iocl: 'oil-iocl.png', hpcl: 'hp.png', bpcl: 'bpcl.png', nayara: 'nayara.png', adani: 'adani.png' };

  var P = {
    petrolPumpName: '',
    address: '',
    mobile: '',
    email: '',
    rsmName: DEFAULT_RSM.name,
    rsmMobile: DEFAULT_RSM.mobile,
    sapCode: '',
    companyId: '',
    width: '',
    length: ''
  };

  var step = 0;
  var companies = [];
  var contact = null;
  var assetBase = '';
  var preview = null;
  var quotation = null;
  var share = null;
  var busy = false;
  var configState = 'loading'; // loading | ready | error

  /* ---------- helpers ---------- */
  function showMsg(msg) {
    var el = $('qmsg');
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function setFieldErr(name, msg) {
    var wrap = document.querySelector('[data-fieldwrap="' + name + '"]');
    if (!wrap) return;
    wrap.classList.toggle('invalid', !!msg);
    var p = wrap.querySelector('.pt-fielderr');
    if (p) { p.textContent = msg || ''; p.hidden = !msg; }
  }

  function clearFieldErrs() {
    document.querySelectorAll('[data-fieldwrap]').forEach(function (w) {
      w.classList.remove('invalid');
      var p = w.querySelector('.pt-fielderr');
      if (p) { p.hidden = true; p.textContent = ''; }
    });
  }

  function mobileError(raw) {
    var n = PT.normaliseMobile(raw);
    if (!n) return 'Enter valid 10-digit mobile (e.g. 9876543210)';
    if (!/^[6-9]\d{9}$/.test(n)) return 'Mobile must start with 6, 7, 8 or 9';
    return '';
  }

  function addressError(raw) {
    var t = String(raw || '').trim();
    if (!t) return 'Pump address is required for quotation PDF';
    if (t.length < 10) return 'Please enter full address (city, district, PIN)';
    return '';
  }

  function validateDetails() {
    var errs = {};
    if (!P.petrolPumpName || !P.petrolPumpName.trim()) errs.petrolPumpName = 'Petrol pump name is required';
    var me = mobileError(P.mobile);
    if (me) errs.mobile = me;
    var ae = addressError(P.address);
    if (ae) errs.address = ae;
    if (P.email && P.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(P.email.trim())) errs.email = 'Enter a valid email address';
    return errs;
  }

  function setBusy(on, btn, label) {
    busy = on;
    if (btn) {
      btn.disabled = on;
      if (on) {
        var keep = btn.dataset.label || btn.textContent;
        btn.dataset.label = keep;
        btn.innerHTML = '<span class="pt-spin"></span>' + (label || 'Please wait…');
      } else {
        btn.disabled = false;
        btn.textContent = btn.dataset.label || label || 'Continue';
      }
    }
  }

  /* ---------- RSM line ---------- */
  function renderRsm() {
    var line = $('rsmLine');
    line.innerHTML = '';
    line.appendChild(document.createTextNode('RSM on PDF: '));
    var b = document.createElement('b');
    b.textContent = P.rsmName || DEFAULT_RSM.name;
    line.appendChild(b);
    line.appendChild(document.createTextNode(' · '));
    var a = document.createElement('a');
    a.href = 'tel:' + String(P.rsmMobile || DEFAULT_RSM.mobile).replace(/\s/g, '');
    a.textContent = P.rsmMobile || DEFAULT_RSM.mobile;
    line.appendChild(a);
  }

  function applyPartnerRsm(p) {
    if (!p) return;
    var name = p.contact_person || p.name;
    var mob = p.whatsapp || p.phone;
    if (name) P.rsmName = name;
    if (mob) P.rsmMobile = mob;
    renderRsm();
  }

  /* ---------- steps ---------- */
  function goStep(n) {
    step = n;
    showMsg('');
    for (var i = 0; i < STEPS; i++) $('panel-' + i).hidden = i !== n;

    document.querySelectorAll('.pt-stepbtn').forEach(function (btn) {
      var s = Number(btn.getAttribute('data-step'));
      btn.classList.toggle('on', s === n);
      btn.classList.toggle('done', s < n);
      btn.disabled = s > n;
      btn.setAttribute('aria-selected', s === n ? 'true' : 'false');
    });

    $('qfoot').hidden = n === 4;
    $('btnBack').hidden = n === 0 || n === 4;
    $('btnNext').hidden = n >= 3;
    $('btnGen').hidden = n !== 3;

    if (n === 1 && configState === 'ready') renderCompanies();
    if (n === 3) renderPreview();
    if (n === 4) renderDone();
    window.scrollTo(0, 0);
  }

  /* ---------- config / companies ---------- */
  function loadConfig() {
    configState = 'loading';
    $('coLoading').hidden = false;
    $('coErr').hidden = true;
    $('coGrid').innerHTML = '';
    PT.apiJson('/quotations/config', { auth: false }).then(function (r) {
      if (!r || !r.success || !r.data) throw new Error((r && r.message) || 'Could not load oil companies.');
      companies = r.data.companies || [];
      contact = r.data.contact || null;
      assetBase = r.data.assetBase || '';
      configState = 'ready';
      $('coLoading').hidden = true;
      renderCompanies();
    }).catch(function (e) {
      configState = 'error';
      $('coLoading').hidden = true;
      var box = $('coErr');
      box.innerHTML = '';
      var span = document.createElement('span');
      span.textContent = (e && e.message) || 'Could not load oil companies.';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ms-btn ms-btn-sec sm';
      btn.style.marginLeft = '12px';
      btn.textContent = 'Try again';
      btn.addEventListener('click', loadConfig);
      box.appendChild(span);
      box.appendChild(btn);
      box.hidden = false;
    });
  }

  function companyLogo(c) {
    if (c.logoUrl) return c.logoUrl;
    var f = LOGO_FILES[c.id];
    if (f && assetBase) return assetBase.replace(/\/$/, '') + '/' + f;
    return '';
  }

  function renderCompanies() {
    var grid = $('coGrid');
    grid.innerHTML = '';
    companies.forEach(function (c) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pt-co' + (P.companyId === c.id ? ' on' : '');
      btn.setAttribute('data-company', c.id);
      btn.setAttribute('aria-pressed', P.companyId === c.id ? 'true' : 'false');

      var logo = companyLogo(c);
      if (logo) {
        var img = document.createElement('img');
        img.src = logo;
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', function () { img.replaceWith(mono(c)); });
        btn.appendChild(img);
      } else {
        btn.appendChild(mono(c));
      }

      var txt = document.createElement('div');
      txt.style.minWidth = '0';
      txt.style.flex = '1';
      var b = document.createElement('b');
      b.textContent = c.label || c.id;
      var s = document.createElement('small');
      s.textContent = c.subject || '';
      txt.appendChild(b);
      txt.appendChild(s);
      btn.appendChild(txt);

      var tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = '✓';
      btn.appendChild(tick);

      grid.appendChild(btn);
    });
  }

  function mono(c) {
    var d = document.createElement('div');
    d.className = 'mono';
    d.textContent = String(c.id || '').toUpperCase();
    return d;
  }

  $('coGrid').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.pt-co');
    if (!btn) return;
    P.companyId = btn.getAttribute('data-company');
    showMsg('');
    renderCompanies();
  });

  /* ---------- size presets ---------- */
  function renderPresets() {
    var wrap = $('presets');
    wrap.innerHTML = '';
    SIZES.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pt-preset';
      b.setAttribute('data-w', s.width);
      b.setAttribute('data-l', s.length);
      b.innerHTML = PT.esc(s.label) + ' <small>(' + s.area + ' SQM)</small>';
      wrap.appendChild(b);
    });
    syncSizeUI();
  }

  function syncSizeUI() {
    var w = Number(P.width), l = Number(P.length);
    document.querySelectorAll('.pt-preset').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-w')) === w && Number(b.getAttribute('data-l')) === l);
    });
    var line = $('areaLine');
    if (P.width && P.length && w > 0 && l > 0) {
      line.textContent = 'Area = ' + (Math.round(w * l * 100) / 100) + ' SQM · GST 18% on estimate';
      line.hidden = false;
    } else {
      line.hidden = true;
    }
  }

  $('presets').addEventListener('click', function (ev) {
    var b = ev.target.closest('.pt-preset');
    if (!b) return;
    P.width = b.getAttribute('data-w');
    P.length = b.getAttribute('data-l');
    $('qWidth').value = P.width;
    $('qLength').value = P.length;
    setFieldErr('width', '');
    setFieldErr('length', '');
    syncSizeUI();
  });

  /* ---------- preview ---------- */
  function renderPreview() {
    if (!preview) return;
    var co = companies.find(function (c) { return c.id === P.companyId; });
    $('prevTitle').textContent = 'Preview — ' + (co ? co.label : (preview.companyLabel || ''));

    $('pvArea').textContent = (preview.area != null ? preview.area : '—') + ' SQM';
    $('pvSubtotal').textContent = PT.money(preview.subtotal);
    $('pvTotal').textContent = PT.money(preview.grandTotal);

    var body = $('pvBody');
    body.innerHTML = '';
    (preview.lineItems || []).forEach(function (it) {
      var tr = document.createElement('tr');
      if (it.complimentary) tr.className = 'free';

      var qty = it.complimentary ? '1' : (it.unit === 'SQM' ? it.quantity : it.unit === 'RMT' ? Math.round(it.quantity) : it.quantity);

      var tdSno = document.createElement('td');
      tdSno.className = 'c';
      tdSno.textContent = it.sno != null ? it.sno : '';

      var tdDesc = document.createElement('td');
      tdDesc.textContent = it.description || '';

      var tdQty = document.createElement('td');
      tdQty.className = 'r';
      tdQty.textContent = qty != null ? String(qty) : '';

      var tdUnit = document.createElement('td');
      tdUnit.className = 'c';
      tdUnit.textContent = it.unit || '—';

      var tdRate = document.createElement('td');
      tdRate.className = 'r';
      if (it.complimentary) {
        var chip = document.createElement('span');
        chip.className = 'pt-chip neutral';
        chip.textContent = 'Complimentary';
        tdRate.appendChild(chip);
      } else {
        tdRate.textContent = PT.money(it.rate);
      }

      var tdAmt = document.createElement('td');
      tdAmt.className = 'r';
      tdAmt.textContent = it.complimentary ? '—' : PT.money(it.amount);

      tr.appendChild(tdSno);
      tr.appendChild(tdDesc);
      tr.appendChild(tdQty);
      tr.appendChild(tdUnit);
      tr.appendChild(tdRate);
      tr.appendChild(tdAmt);
      body.appendChild(tr);
    });

    var gstRate = preview.gstRate != null ? preview.gstRate : 0.18;
    $('pvGstLabel').textContent = 'GST @ ' + Math.round(gstRate * 100) + '%';
    $('pvSub').textContent = PT.money(preview.subtotal);
    $('pvGst').textContent = PT.money(preview.gstAmount);
    $('pvGrand').textContent = PT.money(preview.grandTotal);
  }

  /* ---------- calculate + generate ---------- */
  function calculate() {
    if (busy) return;
    setBusy(true, $('btnNext'), 'Calculating…');
    showMsg('');
    PT.apiJson('/quotations/calculate', {
      auth: false,
      method: 'POST',
      body: { width: Number(P.width), length: Number(P.length), companyId: P.companyId }
    }).then(function (r) {
      if (!r || !r.success) throw new Error((r && r.message) || 'Calculation failed');
      preview = r.data;
      setBusy(false, $('btnNext'));
      goStep(3);
    }).catch(function (e) {
      setBusy(false, $('btnNext'));
      showMsg((e && e.message) || 'Calculation failed');
    });
  }

  function generate() {
    if (busy) return;
    setBusy(true, $('btnGen'), 'Generating PDF…');
    showMsg('');
    var body = {
      petrolPumpName: P.petrolPumpName,
      address: P.address,
      mobile: P.mobile,
      email: P.email,
      rsmName: P.rsmName,
      rsmMobile: P.rsmMobile,
      sapCode: P.sapCode,
      companyId: P.companyId,
      width: Number(P.width),
      length: Number(P.length),
      generatePdf: true
    };
    PT.apiJson('/quotations', { method: 'POST', body: body }).then(function (r) {
      if (!r || !r.success) throw new Error((r && r.message) || 'Save failed');
      quotation = r.data;
      share = r.share || null;
      setBusy(false, $('btnGen'));
      goStep(4);
      if (!share) autoShare();
    }).catch(function (e) {
      setBusy(false, $('btnGen'));
      showMsg((e && e.message) || 'Save failed');
    });
  }

  function autoShare() {
    if (!quotation || !quotation._id || share) return;
    $('dnSharing').hidden = false;
    PT.apiJson('/quotations/' + encodeURIComponent(quotation._id) + '/share', {
      method: 'POST',
      body: { sendEmail: false }
    }).then(function (r) {
      if (r && r.success && r.data) {
        share = r.data;
        renderDone();
      }
    }).catch(function () { /* links stay hidden; PDF still available */ })
      .then(function () { $('dnSharing').hidden = true; });
  }

  /* ---------- done ---------- */
  function renderDone() {
    if (!quotation) return;
    var ref = $('dnRef');
    ref.innerHTML = '';
    ref.appendChild(document.createTextNode('Ref: '));
    var b = document.createElement('b');
    b.textContent = quotation.serialNumber || '—';
    ref.appendChild(b);
    ref.appendChild(document.createTextNode(' · ' + PT.money(quotation.grandTotal) + ' incl. GST'));

    $('dnNote').textContent = 'Saved in Standard Petro records · RSM ' + (quotation.rsmMobile || P.rsmMobile);

    var pdf = $('dnPdf');
    pdf.hidden = false;
    pdf.onclick = function () {
      if (window.SPQuotePDF) { window.SPQuotePDF.download(quotation); return; }
      if (quotation.pdfPath) window.open(PT.assetUrl(quotation.pdfPath), '_blank', 'noopener');
    };

    var waShare = $('dnWaShare');
    if (share && share.whatsappShareUrl) { waShare.href = share.whatsappShareUrl; waShare.hidden = false; }
    else waShare.hidden = true;

    var waClient = $('dnWaClient');
    if (share && share.whatsappClientUrl) { waClient.href = share.whatsappClientUrl; waClient.hidden = false; }
    else waClient.hidden = true;

    var url = $('dnUrl');
    if (share && share.estimateUrl) {
      url.innerHTML = '';
      var a = document.createElement('a');
      a.href = share.estimateUrl;
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.textContent = share.estimateUrl;
      url.appendChild(a);
      url.hidden = false;
    } else {
      url.hidden = true;
    }

    $('dnSharing').hidden = !!share;

    var c = $('dnContact');
    c.textContent = contact ? [contact.brand, contact.phone].filter(Boolean).join(' · ') : '';
  }

  $('dnMore').addEventListener('click', function () {
    var url = (share && share.estimateUrl) || '';
    if (!url) { PT.toast('Share link is not ready yet.', true); return; }
    if (navigator.share) {
      navigator.share({
        title: 'Quotation ' + (quotation && quotation.serialNumber ? quotation.serialNumber : ''),
        text: (share && share.copyText) || '',
        url: url
      }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { PT.toast('Link copied.'); }).catch(function () { PT.toast('Could not copy the link.', true); });
    } else {
      window.prompt('Copy this link', url);
    }
  });

  /* ---------- field bindings ---------- */
  function bindField(id, key) {
    var el = $(id);
    el.addEventListener('input', function () {
      P[key] = el.value;
      setFieldErr(key, '');
    });
  }

  bindField('qPump', 'petrolPumpName');
  bindField('qAddress', 'address');
  bindField('qEmail', 'email');
  bindField('qSap', 'sapCode');

  $('qMobile').addEventListener('input', function () {
    var v = PT.digits(this.value);
    this.value = v;
    P.mobile = v;
    setFieldErr('mobile', '');
  });
  $('qMobile').addEventListener('blur', function () {
    var n = PT.normaliseMobile(P.mobile);
    if (n) { P.mobile = n; this.value = n; }
    var msg = P.mobile ? mobileError(P.mobile) : '';
    setFieldErr('mobile', msg);
  });
  $('qAddress').addEventListener('blur', function () {
    setFieldErr('address', P.address ? addressError(P.address) : '');
  });

  $('qWidth').addEventListener('input', function () {
    P.width = this.value;
    setFieldErr('width', '');
    syncSizeUI();
  });
  $('qLength').addEventListener('input', function () {
    P.length = this.value;
    setFieldErr('length', '');
    syncSizeUI();
  });

  /* Enter key advances on single-line inputs */
  document.querySelectorAll('#panel-0 input, #panel-2 input').forEach(function (el) {
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); onNext(); }
    });
  });

  /* ---------- navigation ---------- */
  function onNext() {
    showMsg('');
    if (step === 0) {
      clearFieldErrs();
      var errs = validateDetails();
      var keys = Object.keys(errs);
      if (keys.length) {
        keys.forEach(function (k) { setFieldErr(k, errs[k]); });
        showMsg('Please fix the highlighted fields.');
        var first = document.querySelector('[data-fieldwrap].invalid input, [data-fieldwrap].invalid textarea');
        if (first) first.focus();
        return;
      }
      goStep(1);
    } else if (step === 1) {
      if (!P.companyId) { showMsg('Select an oil company to continue.'); return; }
      goStep(2);
    } else if (step === 2) {
      if (!P.width || !P.length || Number(P.width) <= 0 || Number(P.length) <= 0) { showMsg('Enter width and length.'); return; }
      if (!P.companyId) { showMsg('Select an oil company first.'); goStep(1); return; }
      calculate();
    }
  }

  $('btnNext').addEventListener('click', onNext);
  $('btnBack').addEventListener('click', function () { if (step > 0) goStep(step - 1); });
  $('btnGen').addEventListener('click', generate);

  $('stepper').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.pt-stepbtn');
    if (!btn || btn.disabled) return;
    var s = Number(btn.getAttribute('data-step'));
    if (s < step) goStep(s);
  });

  /* ---------- init ---------- */
  renderRsm();
  renderPresets();
  applyPartnerRsm(PT.partner());
  PT.apiJson('/channel-partners/profile').then(function (r) {
    if (r && r.success && r.data) applyPartnerRsm(r.data);
  }).catch(function () {});

  loadConfig();
  goStep(0);
})();
