/* Standard Petro — public client estimate page (/estimate/:token) */
(function () {
  'use strict';

  var API = 'https://superagent-2379cc25.base44.app/functions';
  var ASSET = ''; /* the old api host is gone; assets are served from the site */
  var $ = function (id) { return document.getElementById(id); };

  function assetUrl(p) {
    if (!p) return '';
    return /^https?:\/\//i.test(p) ? p : ASSET + (p.charAt(0) === '/' ? p : '/' + p);
  }

  function money(n) {
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
    } catch (e) {
      return '₹' + Math.round(n || 0).toLocaleString('en-IN');
    }
  }

  function showError(msg) {
    $('estLoading').hidden = true;
    $('estBody').hidden = true;
    $('estErrorMsg').textContent = msg || 'This estimate link is invalid or has expired.';
    $('estError').hidden = false;
  }

  var match = window.location.pathname.match(/\/estimate\/([^/]+)\/?$/);
  var token = '';
  try { token = match ? decodeURIComponent(match[1]) : ''; } catch (e) { token = ''; }
  if (!token) { showError('This estimate link is missing its reference.'); return; }

  fetch(API + '/quoteApi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'public', token: token }) })
    .then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    })
    .then(function (out) {
      var d = out.data;
      if (!out.res.ok || !d || !d.success || !d.data) {
        showError((d && d.message) || 'Estimate not found');
        return;
      }
      render(d.data, d.share || null);
    })
    .catch(function () {
      showError('Failed to load estimate. Check your connection and try again.');
    });

  function render(t, share) {
    document.title = (t.petrolPumpName ? t.petrolPumpName + ' · ' : '') + 'Client Estimate | Standard Petro India';

    $('estPump').textContent = t.petrolPumpName || 'Client estimate';
    $('estCompany').textContent = t.companyLabel || 'Standard Petro India';
    $('estRef').textContent = t.serialNumber || '—';
    $('estAddress').textContent = t.address || '—';

    // size: width × length m = area SQM
    var sizeEl = $('estSize');
    sizeEl.textContent = '';
    if (t.width && t.length) {
      sizeEl.appendChild(document.createTextNode(t.width + ' × ' + t.length + ' m = '));
      var b = document.createElement('b');
      b.textContent = (t.area != null ? t.area : (Number(t.width) * Number(t.length))) + ' SQM';
      sizeEl.appendChild(b);
    } else if (t.area != null) {
      var b2 = document.createElement('b');
      b2.textContent = t.area + ' SQM';
      sizeEl.appendChild(b2);
    } else {
      sizeEl.textContent = '—';
    }

    // line items
    var body = $('estItems');
    body.textContent = '';
    (t.lineItems || []).forEach(function (it, idx) {
      var tr = document.createElement('tr');
      if (it.complimentary) tr.className = 'free';

      var tdSno = document.createElement('td');
      tdSno.className = 'c';
      tdSno.textContent = it.sno != null ? it.sno : (idx + 1);

      var tdDesc = document.createElement('td');
      tdDesc.textContent = it.description || '';

      var tdQty = document.createElement('td');
      tdQty.className = 'r';
      var qty = it.complimentary ? '1' : it.quantity;
      tdQty.textContent = (qty != null ? String(qty) : '') + (it.unit ? ' ' + it.unit : '');

      var tdAmt = document.createElement('td');
      tdAmt.className = 'r';
      if (it.complimentary) {
        var chip = document.createElement('span');
        chip.className = 'pt-chip neutral';
        chip.textContent = 'Complimentary';
        tdAmt.appendChild(chip);
      } else {
        tdAmt.textContent = money(it.amount);
      }

      tr.appendChild(tdSno);
      tr.appendChild(tdDesc);
      tr.appendChild(tdQty);
      tr.appendChild(tdAmt);
      body.appendChild(tr);
    });

    // totals
    var pct = Math.round((t.gstRate || 0.18) * 100);
    var hasBreakup = t.subtotal != null || t.gstAmount != null;
    $('estSubRow').hidden = !hasBreakup;
    $('estGstRow').hidden = !hasBreakup;
    $('estSub').textContent = money(t.subtotal);
    $('estGstLabel').textContent = 'GST @ ' + pct + '%';
    $('estGst').textContent = money(t.gstAmount);
    $('estGrand').textContent = money(t.grandTotal);
    $('estTotalLabel').textContent = 'Grand total (incl. GST ' + pct + '%)';
    $('estTotal').textContent = money(t.grandTotal);

    // payment schedule
    var ms = Array.isArray(t.milestones) ? t.milestones : [];
    var mileSec = $('estMileSec');
    var mileList = $('estMiles');
    mileList.textContent = '';
    if (ms.length) {
      ms.forEach(function (m, i) {
        var li = document.createElement('li');
        var left = document.createElement('span');
        var n = document.createElement('span');
        n.className = 'n';
        n.textContent = (i + 1) + '.';
        left.appendChild(n);
        left.appendChild(document.createTextNode(m.label || ''));
        var amt = document.createElement('b');
        amt.textContent = money(m.amount);
        li.appendChild(left);
        li.appendChild(amt);
        mileList.appendChild(li);
      });
      mileSec.hidden = false;
    } else {
      mileSec.hidden = true;
    }

    // actions: the PDF is generated in the browser from this estimate
    var pdf = $('estPdf');
    pdf.hidden = false;
    pdf.onclick = function () {
      if (window.SPQuotePDF) { window.SPQuotePDF.download(t); return; }
      if (t.pdfPath) window.open(assetUrl(t.pdfPath), '_blank', 'noopener');
    };

    var wa = $('estWa');
    if (share && share.whatsappShareUrl) {
      wa.href = share.whatsappShareUrl;
      wa.hidden = false;
    } else {
      wa.hidden = true;
    }

    var copyBtn = $('estCopy');
    copyBtn.addEventListener('click', function () {
      var url = (share && share.estimateUrl) || window.location.href;
      function done() {
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.textContent = 'Copy link'; }, 2000);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt('Copy this link', url); });
      } else {
        window.prompt('Copy this link', url);
      }
    });

    // RSM contact
    var rsmBox = $('estRsm');
    if (t.rsmName || t.rsmMobile) {
      $('estRsmName').textContent = t.rsmName || 'Standard Petro India';
      if (t.rsmMobile) {
        var tel = String(t.rsmMobile).replace(/\s/g, '');
        var a = $('estRsmPhone');
        a.href = 'tel:' + tel;
        a.textContent = t.rsmMobile;
        $('estRsmPhoneWrap').hidden = false;
      } else {
        $('estRsmPhoneWrap').hidden = true;
      }
      rsmBox.hidden = false;
    } else {
      rsmBox.hidden = true;
    }

    $('estLoading').hidden = true;
    $('estError').hidden = true;
    $('estBody').hidden = false;
  }
})();
