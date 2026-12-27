/* Standard Petro — enquiry forms post to the site backend (siteLead). */
(function () {
  var ENDPOINT = 'https://apps-agent-114e3a85.base44.app/functions/siteLead';

  document.querySelectorAll('form[data-sp-lead]').forEach(function (form) {
    var status = form.querySelector('[data-sp-status]');
    var btn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (form.dataset.busy) return;

      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      data.source = form.dataset.source || 'website';
      data.page = location.pathname;

      if (status) { status.className = 'ms-small'; status.textContent = 'Sending…'; }
      form.dataset.busy = '1';
      if (btn) btn.disabled = true;

      try {
        var r = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        var j = {};
        try { j = await r.json(); } catch (err) {}
        if (!r.ok || !j.success) throw new Error(j.message || ('HTTP ' + r.status));
        if (status) {
          status.className = 'ms-small ms-ok';
          status.textContent = j.message || 'Thank you! Our team will contact you shortly.';
        }
        form.reset();
      } catch (err) {
        if (status) {
          status.className = 'ms-small ms-err';
          status.innerHTML = 'Could not send just now. Please call <a href="tel:+917389654447">+91 7389654447</a> or <a href="https://wa.me/917389654447">WhatsApp us</a>.';
        }
      } finally {
        delete form.dataset.busy;
        if (btn) btn.disabled = false;
      }
    });
  });
})();
