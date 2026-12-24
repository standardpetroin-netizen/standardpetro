# standardpetro

Marketing site for Standard Petro India, restyled to the Microsoft.com (en-in) design
language, with the site's existing copy kept as-is. Content and routes come from the live
site at https://standardpetro.in, captured on 2026-12-21.

## Design

Flat surfaces, Segoe UI type, `#0067b8` accent, 2px corners, hairline dividers, card
grids and a light grey footer, i.e. the microsoft.com/en-in pattern. One stylesheet drives
every page: `theme/ms.css`. No webfont requests, no gradients, no photo hero.

## Pages (static, hand-servable)

| URL | File |
| --- | --- |
| `/` | `index.html` |
| `/about-us` | `about-us/index.html` |
| `/products-services` | `products-services/index.html` |
| `/portfolio` | `portfolio/index.html` |
| `/blog` | `blog/index.html` |
| `/certificate` | `certificate/index.html` |
| `/careers` | `careers/index.html` |
| `/channel-partner` | `channel-partner/index.html` |
| `/our-team` | `our-team/index.html` |
| `/contact` | `contact/index.html` (form posts to `https://api.standardpetro.in/api/contact`) |

## Channel Partner portal (static, new design)

The partner area is no longer served by the old app shell. It is rebuilt as static pages in
the same Microsoft.com design language, using `theme/ms.css` plus `theme/portal.css`, with
the same API at `https://api.standardpetro.in/api` and the same `partnerToken` /
`partnerData` localStorage keys, so existing partner logins keep working.

| URL | File | What it does |
| --- | --- | --- |
| `/partner/login` | `partner/login/index.html` | Sign in (`POST /channel-partners/login`), signed-out and session-expired messages |
| `/partner/dashboard` | `partner/dashboard/index.html` | Lead stats and earnings, lead table with status filters, create new lead (`POST /leads`), side visit report (`PUT /leads/my-leads/:id/side-visit-report`), notifications, sign out |
| `/partner/quotation/new` | `partner/quotation/index.html` | 5-step quotation wizard: pump & contact details, oil company (`/quotations/config`), canopy size + presets (`/quotations/calculate`), preview, PDF + share (`POST /quotations`, `POST /quotations/:id/share`) |

Shared script: `partner/portal.js` (API helper, auth guard, formatting, toast).

## The app is still here

The original single-page app shell is kept as `app.html` with its bundle in `assets/`.
`.htaccess` sends the app's own routes (`/quotation`, `/admin*`, `/leads*`, `/estimate/*`,
`/blog/<slug>`, `/portfolio/<slug>`) to it, so the public quotation calculator, estimate
page and admin keep working while the marketing pages and partner portal are the new
static ones. `.htaccess` routes `/partner`, `/partner/login`, `/partner/dashboard` and
`/partner/quotation/new` to the new static partner pages.

## Deploying

Hostinger (hPanel, Advanced, GIT) pulls this repo into the domain's `public_html`.
Apache needs `mod_rewrite` and `AllowOverride All` for `.htaccess`; without it the
extensionless URLs 404 and only `/` works.

## Known problems on the live site (found while capturing, not fixed by this change)

1. Every route except `/` returns Hostinger's "This Page Does Not Exist" (HTTP 404) on a
   direct request, so all 15 URLs in `sitemap.xml` are dead to crawlers. `.htaccess` here
   fixes that once deployed.
2. Every image the app references is missing on the server (`/slides/*`, `/image/*`,
   `/assets/*.jpg` all 404), which is why this redesign uses no photography.
3. `/portfolio` and `/blog` render from an API, so their static versions list only what was
   in the DOM at capture time; the dynamic detail pages still come from `app.html`.
