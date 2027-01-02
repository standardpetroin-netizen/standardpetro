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
| `/contact` | `contact/index.html` (form posts to the `siteLead` function) |
| `/live` | `live/index.html` (live site feed + past sessions) |
| `/project/<token>` | `project/index.html` (client project page, material + worker details for verified emails) |

## Channel Partner portal (static, new design)

The partner area is no longer served by the old app shell. It is rebuilt as static pages in
the same Microsoft.com design language, using `theme/ms.css` plus `theme/portal.css`, with
the Base44 backend at `https://superagent-2379cc25.base44.app/functions` and the same
`partnerToken` / `partnerData` localStorage keys.

| URL | File | What it does |
| --- | --- | --- |
| `/partner/login` | `partner/login/index.html` | Sign in (`POST /channel-partners/login`), signed-out and session-expired messages |
| `/partner/dashboard` | `partner/dashboard/index.html` | Lead stats and earnings, lead table with status filters, create new lead (`POST /leads`), side visit report (`PUT /leads/my-leads/:id/side-visit-report`), notifications, sign out |
| `/partner/quotation/new` | `partner/quotation/index.html` | 5-step quotation wizard: pump & contact details, oil company (`/quotations/config`), canopy size + presets (`/quotations/calculate`), preview, PDF + share (`POST /quotations`, `POST /quotations/:id/share`) |

Shared script: `partner/portal.js` (API helper, auth guard, formatting, toast).

## Client estimate page (static, new design)

`/estimate/<token>` (the link a partner or the team shares on WhatsApp) is also a static page
now: `estimate/index.html` + `estimate/estimate.js`, using `theme/ms.css` and
`theme/portal.css`. It reads the token from the URL and calls
`GET /quotations/public/<token>`, then shows the pump name, company and reference, address,
canopy size, line items with subtotal, GST and grand total, payment schedule, RSM contact,
and Download PDF / WhatsApp / Copy link / New quotation actions.

## Partner admin panel

`/admin` (sign in at `/admin/login`) is a static page in the same design, backed by
`adminApi` and `adminLedger` on the new Base44 backend. It lists partners with approve and
block, releases credit against a partner with a source type (direct sale, indirect sale in
the 100 km territory, company lead, adjustment), shows the credit ledger, decides
redemption requests (approve, reject, mark paid) and assigns leads to partners.

The partner dashboard now carries a "Credits & redemption" card: available credit, earned
and redeemed totals, the credit ledger, a redemption request form (withdrawal, renovation
or products) and the status of earlier requests.

## Live from site (YouTube) and the video archive

A crew on a site can be shown on the website as it works. The admin panel enters the
YouTube link; the site shows it on `/live` (with a Full screen button) and a red LIVE band
appears on the home page while it is on. When the admin ends the session, the video is
archived and the portfolio lists it by itself, with the client details that were typed in.

| Where | What it does |
| --- | --- |
| `/admin` -> **Live** tab | paste the YouTube link, client name, client firm, oil company, city, project, date and a note; **Go live now**, **End live**, **Save as past video**, **Delete** |
| `/live` | the player while live, otherwise "No live work right now" plus the last session; under it, every past session |
| `/portfolio` | "Latest from site": archived sessions as cards with client, oil company, city and date, click to play in a modal; the three hand-picked videos stay under "Featured videos" |
| `/` (home) | the LIVE band under the header, only while a session is on air |

Files: `live/index.html`, `theme/live.js` (strip, player, archive, modal), `theme/live.css`,
the admin section `#sec-live` in `admin/index.html` + `admin/admin.js`.

Storage and the API live in this agent's Base44 app, because the partner app
(`superagent-2379cc25`) is not part of this repo's tooling:

| Function | Used for |
| --- | --- |
| `liveApi` (`https://superagent-c0b0a9a4.base44.app/functions/liveApi`) | `public` (no token: `{live, videos}`), `adminList`, `start`, `end`, `addVideo`, `update`, `remove` |

Entity `LiveSession`: `status` (`live` / `ended`), `youtubeId`, `youtubeUrl`, `title`,
`clientName`, `clientCompany`, `oilCompany`, `city`, `projectName`, `description`,
`thumbnail`, `startedAt`, `endedAt`, `showInPortfolio`, `addedBy`.

Behaviour worth knowing:

- **One live session at a time.** Going live closes whatever was on air.
- **Admin identity is unchanged.** `liveApi` checks the token against the partner app's
  `adminApi`, so the existing `/admin/login` session is the only sign in.
- **A forgotten session closes itself.** A `live` record older than 12 hours is treated as
  finished on the next page load, so a dead player cannot sit on the site for days.
- **Thumbnails and titles come from YouTube** (`oembed`, no API key) when the admin leaves
  the title empty.
- **Nothing is stored twice.** The archive reads the same records the admin panel writes;
  deleting a session removes it from `/live` and the portfolio.

## Client projects: material details and the crew

Each site gets one project record. The admin fills the deep material list, the worker
names and the emails allowed to see them. The client opens a private link, enters their
email, and sees the material sheet and the crew only if that email is verified. Anyone
else sees the project summary and a lock. Worker details are the name only, nothing else.

| Where | What it does |
| --- | --- |
| `/admin` -> **Projects** tab | create a project, copy its client link, edit the project details, add/edit/delete material lines, add/remove worker names, add an email and verify or revoke it |
| `/project/<token>` | project summary and progress for everyone; material sheet (17 columns, totals, delivered vs ordered) and the crew names only after the email is verified; Print / save PDF button |

Material line fields: category, material, brand, specification, size, quantity, unit,
rate, amount (qty x rate), supplier, bill / invoice number, order date, delivery date,
delivered quantity, stored at, status (Ordered, In transit, Delivered, Installed,
Pending) and a remark.

Backend (same Base44 app as the live feed):

| Function | Used for |
| --- | --- |
| `projectApi` (`https://superagent-c0b0a9a4.base44.app/functions/projectApi`) | `view` (no token: `{ token, email }` -> summary always, materials + workers only when verified), `adminList`, `create`, `update`, `remove`, `addMaterial`, `updateMaterial`, `removeMaterial`, `addWorker`, `removeWorker`, `addEmail`, `setEmailVerified`, `removeEmail` |

Entity `SiteProject`: `token`, `title`, `clientName`, `clientFirm`, `oilCompany`, `city`,
`siteAddress`, `status`, `startDate`, `targetDate`, `progress`, `notes`, `materials[]`,
`workers[]` (name only), `accessEmails[]` (`email`, `verified`, `note`, `verifiedOn`).

Rules worth knowing:

- **The gate is on the server.** `view` strips `materials` and `workers` from the response
  unless the email matches a `verified: true` entry for that project, so nothing leaks in
  the page source. Matching is case-insensitive.
- **One sign in still.** Admin actions are checked against the partner app's `adminApi`
  token, the same session `/admin/login` already gives.
- **The link is private.** `/project/<token>` is `noindex` and disallowed in `robots.txt`;
  the page also remembers the visitor's email in local storage so they do not retype it.
- **Printing.** The Print / save PDF button prints the material sheet and the crew only.

## Quotation PDF (generated in the browser)

`theme/quote-pdf.js` builds a real A4 PDF from the quotation data the backend already
returns, so "Download PDF" works without a server-side renderer: the partner wizard's done
step (`/partner/quotation/new`), the public form (`/quotation`, after submitting) and the
client estimate page (`/estimate/<token>`) all call `SPQuotePDF.download(data)`.

The document carries the company block (name, GSTIN, Indore address, phone, email,
website), the client and oil-company details, canopy size, the line-item table with rate
and amount, subtotal / GST / grand total, the amount in words, the payment schedule, the
RSM contact and an authorised-signatory block, with page numbers on multi-page quotes.

The PDF uses the base-14 Helvetica faces, which have no rupee glyph, so amounts print as
`Rs 7,99,568` (the web pages keep `₹`). There is no stored file: the PDF is built from the
record each time it is downloaded, so it always matches the saved quotation.


## Partner + quotation backend (current)

The partner portal, the public quotation form and the client estimate page all run on the
Base44 app `superagent-2379cc25.base44.app`, functions:

| Function | Used for |
| --- | --- |
| `partnerRegister` | channel partner application (status `pending` until approved) |
| `partnerLogin` / `partnerProfile` | sign in with email **or** mobile, session token |
| `partnerApi` | `leads`, `notifications`, `credits`, `redemptions`, `requestRedemption`, `createLead`, `report` |
| `quoteApi` | `config`, `calculate`, `create`, `share`, `public`, `list` |
| `adminApi` | `login`, `partners`, `approvePartner`, `updatePartner`, `credit`, `redemptions`, `decideRedemption`, `leads`, `assignLead` |

`quoteApi` prices every quotation from `rates.json` (see `docs/rate-card.md`) and returns
`ratesAsOn`, which the PDF prints. Entities: Partner, CreditEntry, Redemption, PartnerLead,
Quotation, Notification, AdminUser.

## The app is still here

The original single-page app shell is kept as `app.html` with its bundle in `assets/`.
`.htaccess` sends the app's internal routes (`/admin*`, `/leads*`, `/notifications`,
`/seo`, `/team`, `/blog/<slug>`, `/portfolio/<slug>`, `/contact/success|thank-you`) to it,
so the admin tools keep working while the marketing pages, partner portal and client
estimate page are the new static ones. `.htaccess` routes `/partner`, `/partner/login`,
`/partner/dashboard`, `/partner/quotation/new` and `/estimate/<token>` to the new static
pages, and redirects legacy `/partner-login` to `/partner/login` and `/dashboard` to
`/partner/dashboard`.

The old bundle still contains old-design copies of every public page. To keep them from
ever showing again, `app.html` carries a small guard script: inside the old shell, any
click, `history.pushState`/`replaceState` or back/forward navigation to a public path is
turned into a full page load, so the server answers with the new static page. HTML and
the portal scripts are served with `Cache-Control: no-cache, must-revalidate`.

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

## Lead + visitor backend (Base44 functions)

The public forms and the new-visitor ping post to two Base44 backend functions in the
agent app `apps-agent-114e3a85.base44.app`:

| Function | Called by | Stores |
| --- | --- | --- |
| `POST /functions/siteLead` | `theme/lead-form.js` (contact form, channel-partner apply form) | `WebsiteLead` entity: name, phone, whatsapp, email, area, product, message, source, page |
| `POST /functions/siteVisit` | `theme/pulse.js` on every public static page (first visit per browser only) | `WebsiteVisit` entity: path, title, referrer, utm source, device, approximate city/region/country from IP |

`theme/pulse.js` is included on all 12 public static pages and does nothing for returning
visitors (it keeps an `sp_vid` id in localStorage). Function sources live in the agent
workspace `functions/siteLead.ts` and `functions/siteVisit.ts`. WhatsApp alerts to the
sales numbers are not wired yet: they need a WhatsApp sender (provider key) or the
agent's WhatsApp channel.
