/* Standard Petro — Channel Partner Portal shared helpers */
(function () {
  'use strict';

  var API = 'https://api.standardpetro.in/api';
  var ASSET_BASE = 'https://api.standardpetro.in';

  function token() { return localStorage.getItem('partnerToken'); }

  function partner() {
    try { return JSON.parse(localStorage.getItem('partnerData') || 'null'); } catch (e) { return null; }
  }

  function clearAuth() {
    localStorage.removeItem('partnerToken');
    localStorage.removeItem('partnerData');
  }

  function toLogin(reason) {
    clearAuth();
    window.location.replace('/partner/login' + (reason ? '?' + reason : ''));
  }

  function requireAuth() {
    if (!token()) { window.location.replace('/partner/login'); return false; }
    return true;
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = new Headers(opts.headers || {});
    var t = token();
    if (opts.auth !== false && t) headers.set('Authorization', 'Bearer ' + t);
    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.body !== undefined) {
      init.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    }
    return fetch(API + (path.charAt(0) === '/' ? path : '/' + path), init).catch(function () {
      var err = new Error('Could not reach the server. Check your connection and try again.');
      err.network = true;
      throw err;
    }).then(function (res) {
      if (res.status === 401 && opts.auth !== false) {
        return res.clone().json().catch(function () { return null; }).then(function (j) {
          var m = 'Your session has expired. Please sign in again.';
          toLogin('expired=1&message=' + encodeURIComponent(m));
          var err = new Error(m);
          err.status = 401;
          throw err;
        });
      }
      return res;
    });
  }

  function apiJson(path, opts) {
    return api(path, opts).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok) {
          var msg = (data && (data.message || data.error)) || ('Request failed (' + res.status + ')');
          var err = new Error(msg);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function assetUrl(p) {
    if (!p) return '';
    return /^https?:\/\//i.test(p) ? p : ASSET_BASE + (p.charAt(0) === '/' ? p : '/' + p);
  }

  function money(n) {
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
    } catch (e) {
      return '₹' + Math.round(n || 0).toLocaleString('en-IN');
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function digits(s) { return String(s || '').replace(/\D/g, '').slice(0, 12); }

  function normaliseMobile(s) {
    var d = digits(s);
    if (d.length === 10) return d;
    if (d.length === 12 && d.indexOf('91') === 0) return d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') return d.slice(1);
    return null;
  }

  function statusClass(s) {
    switch (s) {
      case 'New': return 'new';
      case 'Pending': return 'pending';
      case 'In Progress': return 'progress';
      case 'Processing': return 'processing';
      case 'Completed': return 'completed';
      case 'Cancelled': return 'cancelled';
      default: return 'neutral';
    }
  }

  function toast(msg, isErr) {
    var el = document.getElementById('ptToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ptToast';
      el.className = 'pt-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  function fillUser() {
    var p = partner() || {};
    var name = p.name || p.contact_person || 'Partner';
    var company = p.company || p.company_name || '';
    document.querySelectorAll('[data-pt-name]').forEach(function (el) { el.textContent = name; });
    document.querySelectorAll('[data-pt-company]').forEach(function (el) { el.textContent = company; el.hidden = !company; });
  }

  document.addEventListener('DOMContentLoaded', function () {
    fillUser();
    var out = document.getElementById('ptSignOut');
    if (out) {
      out.addEventListener('click', function () {
        clearAuth();
        window.location.replace('/partner/login?logged_out=1');
      });
    }
  });

  window.PT = {
    API: API,
    token: token,
    partner: partner,
    clearAuth: clearAuth,
    toLogin: toLogin,
    requireAuth: requireAuth,
    api: api,
    apiJson: apiJson,
    assetUrl: assetUrl,
    money: money,
    esc: esc,
    digits: digits,
    normaliseMobile: normaliseMobile,
    statusClass: statusClass,
    toast: toast,
    fillUser: fillUser
  };
})();
