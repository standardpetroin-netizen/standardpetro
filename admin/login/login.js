/* Standard Petro: admin sign in */
(function () {
  'use strict';
  if (localStorage.getItem('adminToken')) { window.location.replace('/admin'); return; }

  var API = 'https://superagent-2379cc25.base44.app/functions/adminApi';
  var form = document.getElementById('loginForm');
  var email = document.getElementById('email');
  var pass = document.getElementById('password');
  var btn = document.getElementById('loginBtn');
  var err = document.getElementById('formErr');

  function showErr(msg) {
    if (!msg) { err.hidden = true; err.textContent = ''; return; }
    err.textContent = msg;
    err.hidden = false;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    showErr('');
    var e = email.value.trim(), p = pass.value;
    if (!e || !p) { showErr('Enter your email and password.'); return; }
    btn.disabled = true;
    btn.innerHTML = '<span class="pt-spin"></span>Signing in…';
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', email: e, password: p })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.success || !d.token) throw new Error((d && d.message) || 'Invalid credentials');
      localStorage.setItem('adminToken', d.token);
      localStorage.setItem('adminData', JSON.stringify(d.data || {}));
      window.location.replace('/admin');
    }).catch(function (e2) {
      showErr((e2 && e2.message) || 'Could not sign in. Try again.');
      btn.disabled = false;
      btn.textContent = 'Sign in';
    });
  });
})();
