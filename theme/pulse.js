/* Standard Petro — first-visit ping to the site backend (new visitors only). */
(function () {
  try {
    var KEY = 'sp_vid';
    var vid = null;
    try { vid = localStorage.getItem(KEY); } catch (e) {}
    if (vid) return; // returning visitor, already reported once

    vid = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try { localStorage.setItem(KEY, vid); } catch (e) {}

    var src = '';
    try { src = new URLSearchParams(location.search).get('utm_source') || ''; } catch (e) {}

    fetch('https://apps-agent-114e3a85.base44.app/functions/siteVisit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vid: vid,
        path: location.pathname,
        title: document.title,
        referrer: document.referrer || '',
        source: src
      }),
      keepalive: true
    }).catch(function () {});
  } catch (e) {}
})();
