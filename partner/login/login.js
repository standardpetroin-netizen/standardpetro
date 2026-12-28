/* Standard Petro — Partner login */
(function () {
  'use strict';

  if (localStorage.getItem('partnerToken')) {
    window.location.replace('/partner/dashboard');
    return;
  }

  var form = document.getElementById('loginForm');
  var email = document.getElementById('email');
  var pass = document.getElementById('password');
  var btn = document.getElementById('loginBtn');
  var err = document.getElementById('formErr');
  var flash = document.getElementById('flash');

  var qs = new URLSearchParams(window.location.search);
  if (qs.get('logged_out')) {
    showFlash('ok', 'You have been signed out.');
  } else if (qs.get('expired')) {
    showFlash('error', qs.get('message') || 'Your session has expired. Please sign in again.');
  }
  if (qs.toString()) window.history.replaceState(null, '', window.location.pathname);

  function showFlash(kind, msg) {
    flash.innerHTML = '';
    var d = document.createElement('div');
    d.className = 'pt-alert ' + kind;
    d.textContent = msg;
    flash.appendChild(d);
  }

  function showErr(msg) {
    if (!msg) { err.hidden = true; err.textContent = ''; return; }
    err.textContent = msg;
    err.hidden = false;
  }

  function resetBtn() {
    btn.disabled = false;
    btn.textContent = 'Sign in';
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    showErr('');
    var e = email.value.trim();
    var p = pass.value;
    if (!e || !p) { showErr('Enter your email or mobile number and password.'); return; }
    var who = e.indexOf('@') > -1 ? { email: e } : { phone: e.replace(/\D/g, '') };

    btn.disabled = true;
    btn.innerHTML = '<span class="pt-spin"></span>Signing in…';

    fetch(window.PT.API + '/partnerLogin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ password: p }, who))
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok || !data || !data.token) {
          throw new Error((data && data.message) || 'Login failed. Please try again.');
        }
        localStorage.setItem('partnerToken', data.token);
        localStorage.setItem('partnerData', JSON.stringify(data.partner || data.data || {}));
        window.location.replace('/partner/dashboard');
      });
    }).catch(function (ex) {
      var msg = ex && ex.message ? ex.message : 'Invalid credentials. Please try again.';
      if (ex && ex.name === 'TypeError') msg = 'Could not reach the server. Check your connection and try again.';
      showErr(msg);
      resetBtn();
    });
  });
})();
