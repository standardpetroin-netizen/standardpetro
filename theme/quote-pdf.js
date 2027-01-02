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
  /* the letterhead image carries the company header (about 104 pt) and the footer strip (about 92 pt);
   content stays inside the window between them */
  var TOP = PH - 124;      /* first baseline below the header band (ends 108 pt from the top) */
  var BOTTOM = 94;         /* keep clear of the footer strip (starts 84 pt from the bottom) */
  var LH = (typeof window !== 'undefined' ? window : globalThis).SPQuoteAssets || null;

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
    /* letterhead background: draw the image first so text sits on top */
    /* same placement as the company's own quotation (slightly inside the page edges) */
    if (LH && LH.letterhead) this.cur.push('q 590.6 0 0 825.6 2.2 21.92 cm /Im1 Do Q');
    this.y = TOP - 6;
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
  var RED = '0.757 0.000 0.000', NAVY = '0.075 0.133 0.235', GOLD = '1.000 0.757 0.000', GREY = '0.85 0.85 0.85';
  var PROJECT_BY = { iocl: 'Pre-Engineered Canopy With RVI', hpcl: 'Pre-Engineered Canopy HPCL', bpcl: 'Pre-Engineered Canopy BPCL', jiobp: 'Pre-Engineered Canopy Jio-BP', nayara: 'Pre-Engineered Canopy Nayara', adani: 'Pre-Engineered Canopy Adani' };

  Doc.prototype.fill = function (rgb, x, y, w, h) {
    this.op(rgb + ' rg ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f 0 g');
    return this;
  };
  Doc.prototype.frame = function (x, y, w, h, lw) {
    this.op('0 G ' + (lw || 0.6) + ' w ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re S');
    return this;
  };
  Doc.prototype.textW = function (x, y, s, bold, size, rgb) {
    this.op('BT ' + (bold ? '/F2' : '/F1') + ' ' + size + ' Tf ' + rgb + ' rg ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Td (' + esc(s) + ') Tj ET 0 g');
    return this;
  };
  Doc.prototype.centerW = function (xc, y, s, bold, size, rgb) {
    return this.textW(xc - measure(s, bold, size) / 2, y, s, bold, size, rgb);
  };
  Doc.prototype.image = function (name, x, y, w, h) {
    this.op('q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm /' + name + ' Do Q');
    return this;
  };

  function build(data, contactOverride) {
    var C = contactOverride || CONTACT;
    var d = data || {};
    var doc = new Doc();
    var ref = d.serialNumber || d.reference || '';
    var items = Array.isArray(d.lineItems) ? d.lineItems : [];
    var gstPct = Math.round((d.gstRate != null ? d.gstRate : 0.18) * 100);
    var grand = d.grandTotal != null ? d.grandTotal : d.total;
    var y;
    var X0 = 40, X1 = PW - 40, W0 = X1 - X0;

    doc.page(false, ref);
    y = doc.y;

    /* GSTIN bar and PROJECT banner, as on the company quotation */
    doc.fill(RED, X0, y - 15, W0, 17);
    doc.centerW(PW / 2, y - 11, 'GSTIN-NO ' + C.gstin, true, 11.5, '1 1 1');
    y -= 17;
    doc.fill(NAVY, X0, y - 24, W0, 26);
    var project = 'PROJECT: -  ' + (d.projectTitle || PROJECT_BY[d.companyId] || 'Pre-Engineered Canopy');
    doc.centerW(PW / 2, y - 17, project, true, 14, '1 1 1');
    y -= 42;

    /* Ref / Date row */
    doc.text(X0, y - 6, 'Ref :-  ' + (ref || 'on request'), true, 9.4);
    doc.textRight(X1, y - 6, 'Date ' + dateStr(d.date || d.createdAt), true, 9.4);
    if (d.ratesAsOn) doc.textRight(X1, y - 18, 'Rates as on ' + dateStr(d.ratesAsOn), false, 7.6, 0.4);
    /* oil company logo centred under the PROJECT banner, in place of the company name */
    var lg = (LH && LH.logos) ? LH.logos[d.companyId] : null;
    if (lg) {
      var lh2 = 34, lw2 = lh2 * lg.w / lg.h;
      if (lw2 > 120) { lw2 = 120; lh2 = lw2 * lg.h / lg.w; }
      doc.image('Im4', PW / 2 - lw2 / 2, y + 13 - lh2, lw2, lh2);
    } else {
      doc.centerW(PW / 2, y + 4, (d.companyLabel || '').toUpperCase(), true, 11, '0.075 0.133 0.235');
    }
    y -= 36;

    /* To block */
    var clientName = d.petrolPumpName || d.clientName || 'Client';
    doc.text(X0, y, 'To,', true, 9.6);
    doc.text(X0 + 40, y - 14, clientName.toUpperCase(), true, 10.6);
    var cy = y - 28;
    if (d.address) {
      doc.text(X0, cy, 'Add', true, 9.6);
      wrap(d.address, true, 9.6, 300).forEach(function (ln) { doc.text(X0 + 40, cy, ln, true, 9.6); cy -= 12; });
    }
    doc.text(X0, cy, 'Mob-', true, 9.6);
    doc.text(X0 + 40, cy, d.mobile || '', true, 9.6);
    cy -= 14;
    var rsm = [d.rsmName, d.rsmMobile].filter(Boolean).join('  ');
    doc.fill('0.85 0.85 0.85', X0, cy - 4, 230, 14);
    doc.text(X0 + 2, cy, 'RSM', true, 9.4);
    doc.text(X0 + 40, cy, rsm || 'Standard Petro', true, 9.4);
    cy -= 22;

    /* Subject */
    if (d.subject) {
      wrap('Subject: ' + d.subject, true, 8.8, W0).forEach(function (ln) { doc.text(X0, cy, ln, true, 8.8); cy -= 11.5; });
    }
    cy -= 6;
    doc.text(X0, cy, 'Dear', true, 9.2); doc.text(X0, cy - 11, 'Sir', true, 9.2);
    cy -= 30;
    doc.centerW(PW / 2, cy, 'Thank you for giving us the opportunity to submit a proposal on this Project.', true, 9.2, '0 0 0');
    cy -= 16;
    var intro = 'STANDARD PETRO INDIA offers to carry out Pre-Engineered Canopy as detailed below. The canopy will consist of all the components such as primary member mild steel box columns, truss, beam and frames, and secondary members ties, fascia framing, purlins and bracings. Excluding civil works foundation. We look forward to doing business with you.';
    wrap(intro, false, 8.2, W0 - 20).forEach(function (ln) { doc.centerW(PW / 2, cy, ln, false, 8.2, '0.15 0.15 0.15'); cy -= 10.2; });
    cy -= 8;

    /* scope of supply */
    doc.fill(GOLD, X0, cy - 3, W0, 13);
    doc.centerW(PW / 2, cy, 'SCOPE OF SUPPLY', true, 8.6, '0 0 0');
    cy -= 17;
    var sx = X0 + 80, sw = 330;
    function srow(a, b) {
      doc.frame(sx, cy - 4, sw, 13, 0.5);
      doc.text(sx + 4, cy, a, true, 8.6);
      doc.centerW(sx + 200, cy, b, true, 8.6, '0 0 0');
      cy -= 13;
    }
    srow('Quantity :', 'ONE');
    srow('Application Use :', 'FUEL STATION CANOPY');
    srow('Size (SQM)', (d.width || '') + '  x  ' + (d.length || '') + '  =  ' + (d.area != null ? d.area : ''));
    srow('', 'GST @' + gstPct + '% EXTRA');
    cy -= 4;

    y = cy - 6;
    /* items table continues on the same page when there is room */
    if (y - 90 < BOTTOM) { doc.page(true, ref); y = doc.y; }
    doc.fill(RED, X0, y - 3, W0, 14);
    doc.text(X0 + 4, y, '2. We are offering Part-I  STRUCTURE FABRICATION AND ROOFING, CEILING AND LIGHTING', true, 8.4);
    /* white text on the red bar */
    doc.pages[doc.pages.length - 1].pop();
    doc.textW(X0 + 4, y, '2. We are offering Part-I  STRUCTURE FABRICATION AND ROOFING, CEILING AND LIGHTING', true, 8.4, '1 1 1');
    y -= 17;

    var COLS = [
      { k: 'sno', x: X0, w: 28 },
      { k: 'description', x: X0 + 28, w: 224 },
      { k: 'qty', x: X0 + 252, w: 70 },
      { k: 'rate', x: X0 + 322, w: 86 },
      { k: 'amount', x: X0 + 408, w: W0 - 408 }
    ];
    function tableHead() {
      doc.fill(NAVY, X0, y - 4, W0, 16);
      doc.textW(COLS[0].x + 4, y, 'S No', true, 8, '1 1 1');
      doc.textW(COLS[1].x + 4, y, 'DESCRIPTION', true, 8, '1 1 1');
      doc.textW(COLS[2].x + 6, y, 'AREA / UNIT', true, 8, '1 1 1');
      doc.textW(COLS[3].x + 24, y, 'RATE', true, 8, '1 1 1');
      doc.textW(COLS[4].x + 30, y, 'TOTAL', true, 8, '1 1 1');
      y -= 16;
    }
    tableHead();

    items.forEach(function (it, idx) {
      var desc = wrap(String(it.description || '').toUpperCase(), true, 8, COLS[1].w - 10);
      var rowH = Math.max(18, desc.length * 9.8 + 8);
      if (y - rowH < BOTTOM) { doc.page(true, ref); y = doc.y; tableHead(); }
      var top = y + 3;
      doc.frame(X0, top - rowH, W0, rowH, 0.5);
      [COLS[1].x, COLS[2].x, COLS[3].x, COLS[4].x].forEach(function (cx) {
        doc.op('0 G 0.5 w ' + cx.toFixed(2) + ' ' + (top - rowH).toFixed(2) + ' m ' + cx.toFixed(2) + ' ' + top.toFixed(2) + ' l S');
      });
      var base = top - 11;
      doc.centerW(COLS[0].x + COLS[0].w / 2, base, String(it.sno != null ? it.sno : idx + 1), true, 8.4, '0 0 0');
      desc.forEach(function (ln, i) { doc.text(COLS[1].x + 5, base - i * 9.8, ln, true, 8, 0.05); });
      var mid = top - rowH / 2 - 3;
      var qty = it.complimentary ? '1' : it.quantity;
      doc.centerW(COLS[2].x + COLS[2].w / 2, mid, (qty != null ? String(qty) : '') + (it.unit ? ' ' + it.unit : ''), false, 8.6, '0 0 0');
      doc.textRight(COLS[3].x + COLS[3].w - 6, mid, it.complimentary ? '-' : inr(it.rate), false, 8.8, 0);
      doc.textRight(COLS[4].x + COLS[4].w - 6, mid, it.complimentary ? 'Complimentary' : inr(it.amount), false, 8.8, 0);
      y -= rowH;
    });

    /* totals as navy and red bars like the company quotation */
    if (y - 90 < BOTTOM) { doc.page(true, ref); y = doc.y; }
    y -= 4;
    var tx = X0 + 252, tw = W0 - 252;
    function bar(label, pct, val, rgb) {
      doc.fill(rgb, tx, y - 4, tw, 16);
      doc.centerW(tx + 70, y, label, true, 8.8, '1 1 1');
      if (pct) doc.centerW(tx + 156, y, pct, true, 8.8, '1 1 1');
      doc.textW(X1 - measure(val, true, 9) - 6, y, val, true, 9, '1 1 1');
      y -= 16;
    }
    if (d.subtotal != null) bar('TOTAL', '', inr(d.subtotal), NAVY);
    if (d.gstAmount != null) bar('GST', gstPct + '%', inr(d.gstAmount), RED);
    bar('TOTAL', '', inr(grand), NAVY);
    y -= 6;
    if (grand != null) {
      var wl = wrap('Amount in words: ' + moneyWords(grand), false, 8, W0);
      wl.forEach(function (ln) { doc.text(X0, y, ln, false, 8, 0.25); y -= 10; });
    }
    y -= 8;

    /* terms and conditions, as in the company quotation */
    var TERMS = [
      'Accommodation facility of labour arranged and paid by the pump owner.',
      'Transportation charges shall be borne by the pump owner and will be charged extra.',
      'Total time schedule to carry out work at our site will be 4-6 weeks on site work.',
      'SPI will not be responsible in delivering material on time in case of unavoidable circumstances such as workers strikes, electric supply, natural hazards and such. No claim of any kind will be accepted by the dealer for complimentary work. Complimentary work will be done on the basis of profit accruing to the company or remaining material.',
      'Rates may vary conditionally if the prices fluctuate after generating quotation.',
      'In case of any dispute, the judicial area will be Indore, MP.',
      'Party arranges all amenities required for canopy making, e.g. electricity, steel ladder, bamboo ladder and hydra for structure erection.',
      'Kindly follow the payment condition, for saving the time of project.',
      'Standard Petro will not be responsible for any damage caused by storm or rain during the project.',
      'After dump, material responsibility of the dealer.',
      'Complimentary works are offered on this particular quotation price only. If there is any change from the very first given quotation, complimentary work is chargeable at actual market value.',
      'Dismantling charges have not been included in this quotation and shall be charged separately based on the actual site requirements.',
      'If the pump owner does not make the payment on time and the labour has to sit empty because of that, the damage caused will be compensated by the pump owner. If all payments are not made by the dealer on time, he will not be entitled to complimentary work.'
    ];
    if (y - 40 < BOTTOM) { doc.page(true, ref); y = doc.y; }
    doc.fill(RED, X0, y - 3, W0, 14);
    doc.textW(X0 + 4, y, 'TERMS & CONDITIONS', true, 8.6, '1 1 1');
    y -= 17;
    TERMS.forEach(function (t, i) {
      var lines = wrap(t, false, 8, W0 - 22);
      if (y - lines.length * 9.6 < BOTTOM) { doc.page(true, ref); y = doc.y; }
      doc.text(X0 + 6, y, String(i + 1), true, 8.2);
      lines.forEach(function (ln) { doc.text(X0 + 20, y, ln, false, 8, 0.1); y -= 9.6; });
      y -= 2.2;
    });
    y -= 6;

    /* payment terms */
    var ms = Array.isArray(d.milestones) ? d.milestones : [];
    if (ms.length) {
      if (y - (30 + ms.length * 15) < BOTTOM) { doc.page(true, ref); y = doc.y; }
      doc.fill(RED, X0, y - 3, W0, 14);
      doc.textW(X0 + 4, y, '3.5 PAYMENT TERMS', true, 8.6, '1 1 1');
      y -= 18;
      doc.text(X0 + 4, y, 'We expect you to make payment as under', false, 8.4, 0.15);
      y -= 12;
      ms.forEach(function (m, i) {
        doc.frame(X0, y - 4, W0, 15, 0.5);
        doc.op('0 G 0.5 w ' + (X0 + 28) + ' ' + (y - 4) + ' m ' + (X0 + 28) + ' ' + (y + 11) + ' l S');
        doc.op('0 G 0.5 w ' + (X0 + 370) + ' ' + (y - 4) + ' m ' + (X0 + 370) + ' ' + (y + 11) + ' l S');
        doc.centerW(X0 + 14, y, String(i + 1), false, 8.6, '0 0 0');
        doc.text(X0 + 34, y, m.label || '', false, 8.6, 0.05);
        doc.textRight(X1 - 6, y, inr(m.amount), false, 8.8, 0);
        y -= 15;
      });
      doc.frame(X0, y - 4, W0, 15, 0.5);
      doc.text(X0 + 34, y, 'Total Project Amount Including GST', true, 9);
      doc.textRight(X1 - 6, y, inr(grand), true, 9.2, 0);
      y -= 24;
    }

    /* bank details with stamp */
    var BANK_H = 150;
    if (y - BANK_H < BOTTOM) { doc.page(true, ref); y = doc.y; }
    doc.fill(GOLD, X0, y - 3, W0, 14);
    doc.centerW(PW / 2, y, '4. BANK DETAIL:', true, 9, '0 0 0');
    y -= 20;
    if (LH && LH.icici) {
      var iw = 90, ih = iw * LH.icici.h / LH.icici.w;
      doc.image('Im3', PW / 2 - iw / 2, y - ih + 4, iw, ih);
      y -= ih + 8;
    }
    var BK = [['NAME OF ACCOUNT HOLDER', 'STANDARD PETRO INDIA PVT.LTD'], ['ICICI BANK BRANCH', 'C21 BUSINESSPARK INDORE 452001'], ['ACCOUNT NUMBER', '725005000232'], ['IFSC CODE', 'ICIC0007250']];
    BK.forEach(function (r) {
      doc.frame(X0, y - 4, W0, 15, 0.5);
      doc.op('0 G 0.5 w ' + (X0 + 190) + ' ' + (y - 4) + ' m ' + (X0 + 190) + ' ' + (y + 11) + ' l S');
      doc.text(X0 + 4, y, r[0], true, 8.8);
      doc.text(X0 + 196, y, r[1], true, 8.8);
      y -= 15;
    });
    y -= 16;
    doc.centerW(PW / 2 + 40, y, 'Yours Faithfully', true, 9.2, '0 0 0');
    y -= 6;
    if (LH && LH.stamp) {
      var sw2 = 62, sh2 = sw2 * LH.stamp.h / LH.stamp.w;
      doc.image('Im2', PW / 2 + 40 - sw2 / 2, y - sh2, sw2, sh2);
      y -= sh2 + 12;
    } else { y -= 40; }
    doc.centerW(PW / 2 + 40, y, 'For- STANDARD PETRO INDIA PVT.LTD.', true, 9.2, '0 0 0');

    return assemble(doc.pages, d.companyId);
  }

  /* ---------- file assembly ---------- */
  function b64bytes(b64) {
    var bin = (typeof atob === 'function') ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function strBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }

  function assemble(pages, companyId) {
    var n = pages.length;
    /* objects: 1 catalog, 2 pages, 3 F1, 4 F2, 5 Im1, 6 Im2, 7 Im3, 8 Im4 (company logo), then page+content pairs */
    var imgs = [];
    var resX = '';
    if (LH && LH.letterhead) { imgs.push({ id: 5, name: 'Im1', a: LH.letterhead }); }
    if (LH && LH.stamp) { imgs.push({ id: 6, name: 'Im2', a: LH.stamp }); }
    if (LH && LH.icici) { imgs.push({ id: 7, name: 'Im3', a: LH.icici }); }
    var lgA = (LH && LH.logos) ? LH.logos[companyId || ''] : null;
    if (lgA) { imgs.push({ id: 8, name: 'Im4', a: lgA }); }
    imgs.forEach(function (im) { resX += '/' + im.name + ' ' + im.id + ' 0 R '; });

    var firstPageObj = 9;   /* 5 to 8 are images (letterhead, stamp, ICICI, company logo) */
    var kids = [];
    for (var i = 0; i < n; i++) kids.push((firstPageObj + i * 2) + ' 0 R');

    var chunks = [];
    var offsets = {};
    var pos = 0;
    function push(u8) { chunks.push(u8); pos += u8.length; }
    function pushStr(str) { push(strBytes(str)); }
    function obj(id, bodyStr, streamU8) {
      offsets[id] = pos;
      pushStr(id + ' 0 obj\n' + bodyStr);
      if (streamU8) { pushStr('\nstream\n'); push(streamU8); pushStr('\nendstream'); }
      pushStr('\nendobj\n');
    }

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    /* keep object ids 5 to 8 even when an image is missing, so page objects never shift */
    [5, 6, 7, 8].forEach(function (id) {
      var im = null;
      imgs.forEach(function (x) { if (x.id === id) im = x; });
      if (im) {
        var bytes = b64bytes(im.a.b64);
        obj(id, '<< /Type /XObject /Subtype /Image /Width ' + im.a.w + ' /Height ' + im.a.h +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + bytes.length + ' >>', bytes);
      } else {
        obj(id, '<< /Length 0 >>', new Uint8Array(0));
      }
    });

    pages.forEach(function (stream, i) {
      var content = stream.join('\n');
      var pageId = firstPageObj + i * 2, contentId = pageId + 1;
      obj(pageId, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] ' +
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ' + resX + '>> >> /Contents ' + contentId + ' 0 R >>');
      var cu = strBytes(content);
      obj(contentId, '<< /Length ' + cu.length + ' >>', cu);
    });

    var total = firstPageObj + n * 2;
    var xrefPos = pos;
    var x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var id = 1; id < total; id++) x += ('0000000000' + offsets[id]).slice(-10) + ' 00000 n \n';
    x += 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    pushStr(x);

    var all = new Uint8Array(pos), off = 0;
    chunks.forEach(function (c) { all.set(c, off); off += c.length; });
    return { bytes: all, pages: n };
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
