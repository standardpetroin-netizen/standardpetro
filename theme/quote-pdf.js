/* Standard Petro: client-side quotation PDF.
 *
 * Builds a real A4 PDF in the browser from the quotation data the backend already
 * returns (quoteCalculate / quoteCreate / quotePublic), so "Download PDF" works
 * without a server-side PDF renderer. No dependencies, no network.
 *
 * Usage:
 *   SPQuotePDF.download(data)          -> saves "StandardPetro-Quotation-<ref>.pdf"
 *   SPQuotePDF.build(data)             -> { blob, filename, bytes }
 *   SPQuotePDF.contact = { ... }       -> override the company block
 *
 * The PDF uses the base-14 Helvetica faces (WinAnsi), which have no rupee glyph,
 * so amounts are written "Rs 7,99,568" (the page itself keeps the rupee symbol).
 */
(function (global) {
  'use strict';

  var CONTACT = {
    name: 'Standard Petro India Pvt. Ltd.',
    gstin: '23ABHCS3750N1Z1',
    address: '2nd Floor, 4, in front of HDFC Bank, Vishal Nagar, Indore, Madhya Pradesh 452012',
    phone: '+91-62680-12634',
    email: 'info@standardpetro.in',
    website: 'www.standardpetro.in'
  };

  var PW = 595.28, PH = 841.89, M = 40, CW = PW - M * 2;
  var BOTTOM = 96; /* keep clear of the footer */

  /* Helvetica / Helvetica-Bold advance widths for chars 32..126 (per 1000 units) */
  var W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

  /* non-ASCII -> WinAnsi byte escapes (₹ has no glyph, so it becomes "Rs ") */
  var MAP = (function () {
    var o = {}, c = String.fromCharCode;
    o['\u20b9'] = 'Rs '; o['\u2019'] = c(146); o['\u2018'] = c(145);
    o['\u201c'] = c(147); o['\u201d'] = c(148); o['\u2013'] = c(150);
    o['\u2014'] = c(151); o['\u00b7'] = c(183); o['\u00d7'] = c(215);
    o['\u00b0'] = c(176); o['\u00a9'] = c(169); o['\u2022'] = c(149);
    o['\u00ae'] = c(174);
    return o;
  })();

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7e]/g, function (c) { return MAP[c] || '?'; });
  }

  function measure(s, bold, size) {
    var t = String(s == null ? '' : s), tbl = bold ? W_BOLD : W_REG, w = 0, i, c;
    for (i = 0; i < t.length; i++) {
      c = t.charCodeAt(i);
      w += (c >= 32 && c <= 126) ? tbl[c - 32] : (MAP[t.charAt(i)] ? 556 : 500);
    }
    return w * size / 1000;
  }

  function wrap(s, bold, size, maxW) {
    var words = String(s == null ? '' : s).split(/\s+/), out = [], line = '', test;
    for (var i = 0; i < words.length; i++) {
      if (!words[i]) continue;
      test = line ? line + ' ' + words[i] : words[i];
      if (measure(test, bold, size) > maxW && line) { out.push(line); line = words[i]; }
      else line = test;
    }
    if (line) out.push(line);
    return out.length ? out : [''];
  }

  /* ---------- numbers ---------- */
  function inr(n) {
    var v = Math.round(Number(n) || 0), neg = v < 0, s = String(Math.abs(v));
    var last3 = s.slice(-3), rest = s.slice(0, -3);
    if (rest) rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return (neg ? '-' : '') + (rest ? rest + ',' + last3 : last3);
  }
  function money(n) { return 'Rs ' + inr(n); }

  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
  function three(n) {
    var h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(ONES[h] + ' Hundred');
    if (r) out.push(two(r));
    return out.join(' ');
  }
  function words(num) {
    var n = Math.round(Math.abs(Number(num) || 0));
    if (!n) return 'Zero';
    var parts = [], crore = Math.floor(n / 10000000); n %= 10000000;
    var lakh = Math.floor(n / 100000); n %= 100000;
    var thou = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(three(crore) + ' Crore');
    if (lakh) parts.push(three(lakh) + ' Lakh');
    if (thou) parts.push(three(thou) + ' Thousand');
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  function moneyWords(n) {
    return 'Rupees ' + words(n) + (Math.round(Math.abs(Number(n) || 0)) ? ' Only' : '');
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dateStr(d) {
    var x = d ? new Date(d) : new Date();
    if (isNaN(x.getTime())) x = new Date();
    return x.getDate() + ' ' + MONTHS[x.getMonth()] + ' ' + x.getFullYear();
  }

  /* ---------- PDF document ---------- */
  function Doc() {
    this.pages = [];
    this.cur = null;
    this.y = 0;
  }
  Doc.prototype.page = function (compact, ref) {
    this.cur = [];
    this.pages.push(this.cur);
    if (compact) {
      this.text(M, PH - 46, CONTACT.name, true, 9.5, 0.25);
      this.textRight(PW - M, PH - 46, 'Quotation ' + (ref ? '· ' + ref : ''), false, 9, 0.45);
      this.rule(M, PH - 54, PW - M, 0.7, 0.75);
      this.y = PH - 72;
    } else {
      this.y = PH - 54;
    }
    return this;
  };
  Doc.prototype.op = function (s) { this.cur.push(s); };
  Doc.prototype.text = function (x, y, s, bold, size, grey) {
    var g = grey == null ? 0 : grey;
    this.op('BT ' + (bold ? '/F2' : '/F1') + ' ' + size + ' Tf ' + g + ' g ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Td (' + esc(s) + ') Tj ET');
    return this;
  };
  Doc.prototype.textRight = function (xr, y, s, bold, size, grey) {
    return this.text(xr - measure(s, bold, size), y, s, bold, size, grey);
  };
  Doc.prototype.textCenter = function (xc, y, s, bold, size, grey) {
    return this.text(xc - measure(s, bold, size) / 2, y, s, bold, size, grey);
  };
  Doc.prototype.rule = function (x1, y, x2, w, grey) {
    var g = grey == null ? 0.78 : grey;
    this.op(g + ' G ' + (w || 0.6) + ' w ' + x1.toFixed(2) + ' ' + y.toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + y.toFixed(2) + ' l S 0 G');
    return this;
  };
  Doc.prototype.accentBox = function (x, y, w, h) {
    this.op('0 0.404 0.722 rg ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f 0 g');
    return this;
  };
  Doc.prototype.box = function (x, y, w, h, grey) {
    this.op((grey == null ? 0.94 : grey) + ' g ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f 0 g');
    return this;
  };

  /* ---------- layout ---------- */
  function build(data, contactOverride) {
    var C = contactOverride || CONTACT;
    var d = data || {};
    var doc = new Doc();
    var ref = d.serialNumber || d.reference || '';
    var items = Array.isArray(d.lineItems) ? d.lineItems : [];
    var gstPct = Math.round((d.gstRate != null ? d.gstRate : 0.18) * 100);
    var grand = d.grandTotal != null ? d.grandTotal : d.total;
    var y;

    doc.page(false, ref);
    y = doc.y;

    /* header */
    doc.text(M, y, C.name, true, 15.5);
    doc.text(M, y - 13, C.address, false, 7.6, 0.35);
    doc.text(M, y - 23, 'GSTIN ' + C.gstin + '  ·  ' + C.phone + '  ·  ' + C.email + '  ·  ' + C.website, false, 7.6, 0.35);
    doc.textRight(PW - M, y, 'QUOTATION', true, 19);
    doc.textRight(PW - M, y - 14, ref ? 'Ref ' + ref : 'Reference on request', false, 8.6, 0.3);
    doc.textRight(PW - M, y - 24, 'Date ' + dateStr(d.createdAt || d.date), false, 8.6, 0.3);
    /* the backend reports which rate card priced this quotation */
    if (d.ratesAsOn) doc.textRight(PW - M, y - 34, 'Rates as on ' + dateStr(d.ratesAsOn), false, 8.0, 0.45);
    doc.accentBox(M, y - 33, CW, 2.6);
    y -= 52;

    /* client + project */
    var clientName = d.petrolPumpName || d.clientName || 'Client';
    doc.text(M, y, 'TO', true, 7.4, 0.45);
    doc.text(M, y - 13, clientName, true, 11.5);
    var cy = y - 25;
    if (d.address) {
      wrap(d.address, false, 8.8, 300).forEach(function (ln) { doc.text(M, cy, ln, false, 8.8, 0.25); cy -= 11; });
    }
    var contactBits = [];
    if (d.mobile) contactBits.push('Mobile ' + d.mobile);
    if (d.email) contactBits.push(d.email);
    if (d.sapCode) contactBits.push('SAP ' + d.sapCode);
    if (contactBits.length) { doc.text(M, cy, contactBits.join('  ·  '), false, 8.4, 0.4); cy -= 11; }

    var rx = M + CW;
    var ry = y;
    doc.textRight(rx, ry, 'OIL COMPANY', true, 7.4, 0.45);
    doc.textRight(rx, ry - 13, d.companyLabel || '—', true, 10.5);
    ry -= 25;
    var sizeBits = [];
    if (d.width && d.length) sizeBits.push(d.width + ' × ' + d.length + ' m');
    if (d.area != null) sizeBits.push(d.area + ' SQM');
    if (d.columnQty) sizeBits.push(d.columnQty + ' columns');
    doc.textRight(rx, ry, 'CANOPY', true, 7.4, 0.45);
    doc.textRight(rx, ry - 12, sizeBits.join('  ·  ') || '—', false, 8.8, 0.25);

    y = Math.min(cy, ry - 12) - 18;

    if (d.subject) {
      var sl = wrap('Subject: ' + d.subject, true, 8.6, CW);
      sl.forEach(function (ln) { doc.text(M, y, ln, true, 8.6, 0.15); y -= 11; });
      y -= 8;
    }

    /* items table */
    var COLS = [
      { k: 'sno', x: M, w: 26, right: false },
      { k: 'description', x: M + 26, w: 209, right: false },
      { k: 'qty', x: M + 235, w: 76, right: true },
      { k: 'rate', x: M + 311, w: 88, right: true },
      { k: 'amount', x: M + 399, w: 116.28, right: true }
    ];

    function tableHead() {
      doc.box(M, y - 4, CW, 19, 0.92);
      doc.text(COLS[0].x + 4, y + 2, '#', true, 8, 0.15);
      doc.text(COLS[1].x + 4, y + 2, 'Description', true, 8, 0.15);
      doc.textRight(COLS[2].x + COLS[2].w - 4, y + 2, 'Qty', true, 8, 0.15);
      doc.textRight(COLS[3].x + COLS[3].w - 4, y + 2, 'Rate', true, 8, 0.15);
      doc.textRight(COLS[4].x + COLS[4].w - 4, y + 2, 'Amount', true, 8, 0.15);
      y -= 19;
    }

    doc.rule(M, y + 2, PW - M, 0.8, 0.55);
    y -= 3;
    tableHead();

    items.forEach(function (it, idx) {
      var desc = wrap(it.description || '', false, 8.8, COLS[1].w - 8);
      var rowH = Math.max(17, desc.length * 10.6 + 7);
      if (y - rowH < BOTTOM) {
        doc.page(true, ref);
        y = doc.y;
        doc.rule(M, y + 2, PW - M, 0.8, 0.55);
        y -= 3;
        tableHead();
      }
      var base = y - 8;
      doc.text(COLS[0].x + 4, base, it.sno != null ? it.sno : (idx + 1), false, 8.4, 0.45);
      desc.forEach(function (ln, i) { doc.text(COLS[1].x + 4, base - i * 10.6, ln, false, 8.8, 0.1); });
      var qty = it.complimentary ? '1' : it.quantity;
      doc.textRight(COLS[2].x + COLS[2].w - 4, base, (qty != null ? String(qty) : '') + (it.unit ? ' ' + it.unit : ''), false, 8.6, 0.25);
      doc.textRight(COLS[3].x + COLS[3].w - 4, base, it.complimentary ? '—' : money(it.rate), false, 8.6, 0.25);
      doc.textRight(COLS[4].x + COLS[4].w - 4, base, it.complimentary ? 'Complimentary' : money(it.amount), it.complimentary, 8.6, it.complimentary ? 0.4 : 0.1);
      y -= rowH;
      doc.rule(M, y + 5, PW - M, 0.4, 0.88);
    });

    /* totals */
    if (y - 110 < BOTTOM) { doc.page(true, ref); y = doc.y; }
    y -= 6;
    var labelR = M + 400, valR = PW - M - 4;
    function totalRow(label, val, bold, size) {
      doc.textRight(labelR, y, label, bold, size || 9, bold ? 0.1 : 0.35);
      doc.textRight(valR, y, val, bold, size || 9, bold ? 0.1 : 0.2);
      y -= (size || 9) + 7;
    }
    if (d.subtotal != null) totalRow('Subtotal', money(d.subtotal));
    if (d.gstAmount != null) totalRow('GST @ ' + gstPct + '%', money(d.gstAmount));
    doc.rule(labelR - 30, y + 6, valR, 0.7, 0.55);
    y -= 2;
    doc.box(labelR - 34, y - 8, valR - labelR + 34, 22, 0.93);
    totalRow('Grand total', money(grand), true, 11);
    y -= 4;

    if (grand != null) {
      wrap(moneyWords(grand), false, 8, CW - 60).forEach(function (ln, i) {
        doc.text(M, y - i * 10, i === 0 ? 'Amount in words: ' + ln : ln, i === 0, 8, 0.3);
        y -= i === 0 ? 0 : 0;
      });
      y -= Math.max(12, wrap(moneyWords(grand), false, 8, CW - 60).length * 10);
    }

    /* payment schedule */
    var ms = Array.isArray(d.milestones) ? d.milestones : [];
    if (ms.length) {
      if (y - (24 + ms.length * 13) < BOTTOM) { doc.page(true, ref); y = doc.y; }
      y -= 6;
      doc.text(M, y, 'Payment schedule', true, 9);
      y -= 14;
      ms.forEach(function (m) {
        doc.text(M + 2, y, m.label || '', false, 8.8, 0.2);
        doc.textRight(valR, y, (m.pct != null ? m.pct + '%' : '') + (m.amount != null ? '  ·  ' + money(m.amount) : ''), false, 8.8, 0.2);
        y -= 13;
      });
    }

    /* notes + RSM */
    if (y - 60 < BOTTOM) { doc.page(true, ref); y = doc.y; }
    y -= 10;
    doc.rule(M, y + 6, PW - M, 0.5, 0.85);
    y -= 6;
    var notes = [
      'This estimate is indicative. Final terms per the signed agreement with ' + C.name.replace(/\.$/, '') + '.',
      'Prices are based on the canopy size shown; any change in scope or site conditions may revise the amount.',
      'GST @ ' + gstPct + '% is included as shown above.'
    ];
    notes.forEach(function (n) {
      wrap(n, false, 7.8, CW).forEach(function (ln) { doc.text(M, y, ln, false, 7.8, 0.4); y -= 9.6; });
    });
    y -= 6;
    var rsm = [d.rsmName, d.rsmMobile].filter(Boolean).join('  ·  ');
    if (rsm) doc.text(M, y, 'Your RSM: ' + rsm, true, 8.6, 0.2);

    /* signatory block */
    if (y - 60 > BOTTOM) {
      var sy = y - 34;
      doc.textRight(PW - M, sy, 'For ' + C.name.replace(/\.$/, ''), true, 8.8, 0.15);
      doc.rule(PW - M - 130, sy - 30, PW - M, 0.6, 0.7);
      doc.textRight(PW - M, sy - 40, 'Authorised Signatory', false, 8.2, 0.4);
    }

    /* footers */
    var pages = doc.pages;
    pages.forEach(function (stream, i) {
      stream.push('0.6 G 0.5 w ' + M + ' 56 m ' + (PW - M) + ' 56 l S 0 G');
      stream.push('BT /F1 7.4 Tf 0.45 g ' + M + ' 44 Td (' + esc(C.name + '  ·  GSTIN ' + C.gstin + '  ·  ' + C.website) + ') Tj ET');
      var pn = 'Page ' + (i + 1) + ' of ' + pages.length;
      stream.push('BT /F1 7.4 Tf 0.45 g ' + (PW - M - measure(pn, false, 7.4)).toFixed(2) + ' 44 Td (' + esc(pn) + ') Tj ET');
    });

    return assemble(doc.pages);
  }

  /* ---------- file assembly ---------- */
  function assemble(pages) {
    var objs = [];
    var n = pages.length;
    var firstPageObj = 5;
    var kids = [];
    for (var i = 0; i < n; i++) kids.push((firstPageObj + i * 2) + ' 0 R');

    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    pages.forEach(function (stream) {
      var content = stream.join('\n');
      var pageObj = firstPageObj + objs.length - 4; /* not used; ids assigned below */
      objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] ' +
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (pageObj + 1) + ' 0 R >>');
      objs.push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
      void pageObj;
    });

    var out = '%PDF-1.4\n';
    var offsets = [];
    objs.forEach(function (body, idx) {
      offsets.push(out.length);
      out += (idx + 1) + ' 0 obj\n' + body + '\nendobj\n';
    });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (o) {
      out += ('0000000000' + o).slice(-10) + ' 00000 n \n';
    });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';

    var bytes = new Uint8Array(out.length);
    for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return { bytes: bytes, pages: n };
  }

  function filename(d) {
    var ref = (d && (d.serialNumber || d.reference)) || 'estimate';
    return 'StandardPetro-Quotation-' + String(ref).replace(/[^A-Za-z0-9._-]/g, '') + '.pdf';
  }

  function toBlob(bytes) {
    return new Blob([bytes], { type: 'application/pdf' });
  }

  var API = {
    contact: CONTACT,
    build: function (data) {
      var res = build(data, API.contact);
      return { blob: toBlob(res.bytes), filename: filename(data), bytes: res.bytes, pages: res.pages };
    },
    download: function (data) {
      var out = API.build(data);
      var url = URL.createObjectURL(out.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = out.filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
      return out;
    },
    /* exposed for tests */
    _internal: { measure: measure, money: money, moneyWords: moneyWords, inr: inr }
  };

  global.SPQuotePDF = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
