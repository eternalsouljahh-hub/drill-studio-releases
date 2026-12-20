// Cookie-free visitor counts (Cloudflare Web Analytics). No cookies, no personal profiles.
// Paste the site token from Cloudflare (Web Analytics -> drill-studio.com -> "Manage site" snippet) below.
// It isn't secret: it's visible in every page's source. Empty = analytics off.
(function () {
  var TOKEN = '997cf94a562245bfadb039586663a312';
  if (!TOKEN || location.hostname !== 'drill-studio.com' && location.hostname !== 'www.drill-studio.com') return;
  var s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN }));
  document.head.appendChild(s);
})();
