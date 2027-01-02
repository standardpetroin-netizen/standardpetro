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

## Quotation rates (fixed by the owner)

Quotations are priced from `packageRates` in `rates.json`: **Rs 6,500 per sqm for every
petrol pump and Rs 7,000 per sqm for Jio-BP only**, GST 18% extra. The quotation lists the
same 11 lines as the real HPCL quotation (structure, roofing, false ceiling, 80 W lights,
copper cable, speakers, 3 side ACP fascia, column cladding, column spreader, logo, lube
display). Each line takes a fixed share of the package (`lineShares`, taken from the real
12 x 25 m HPCL quotation SPI/HP2026/00611388), and quantities follow that quotation
(lights about 0.08 per sqm, cable about 0.9 rmt per sqm, fascia = perimeter, columns on an
8 to 9 m span). The monthly workflow only reports the market price and never edits these rates.

## Partner admin panel

`/admin` (sign in at `/admin/login`) is a static page in the same design, backed by
`adminApi` and `adminLedger` on the new Base44 backend. It lists partners with approve and
block, releases credit against a partner with a source type (direct sale, indirect sale in
the 100 km territory, company lead, adjustment), shows the credit ledger, decides
redemption requests (approve, reject, mark paid) and assigns leads to partners.

The partner dashboard now carries a "Credits & redemption" card: available credit, earned
and redeemed totals, the credit ledger, a redemption request form (withdrawal, renovation
or products) and the status of earlier requests.

## Quotation PDF (generated in the browser)

`theme/quote-pdf.js` builds a real A4 PDF from the quotation data the backend already
returns, so "Download PDF" works without a server-side renderer: the partner wizard's done
step (`/partner/quotation/new`), the public form (`/quotation`, after submitting) and the
client estimate page (`/estimate/<token>`) all call `SPQuotePDF.download(data)`.

The document carries the company block (name, GSTIN, Indore address, phone, email,
website), the oil company's logo centred under the PROJECT banner (the HPCL, IOCL, BPCL,
Jio-BP, Nayara or Adani mark from `theme/quote-assets.js`, falling back to the company
name as text when no mark is stored), the client and oil-company details, canopy size, the line-item table with rate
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

| `quoteLead` | mails every quotation enquiry to standardpetro.in@gmail.com (see below) |

`quoteApi` prices every quotation from `rates.json` (see `docs/rate-card.md`) and returns
`ratesAsOn`, which the PDF prints. Entities: Partner, CreditEntry, Redemption, PartnerLead,
Quotation, Notification, AdminUser.

## Enquiry mail to the office

The public quotation form (`/quotation`) validates the site details before it calculates:
the mobile number must be 10 digits starting 6 to 9 (`+91`/`0` prefixes are stripped), and
the email must be a real-looking address, not a mistyped domain (`gmail.con`) or a
temporary inbox. On **Calculate estimate** the details and the estimate lines are posted to
the `quoteLead` function at `https://superagent-44c8ecf8.base44.app/functions/quoteLead`,
which mails them to **standardpetro.in@gmail.com** through the connected Google Workspace
account, with the client's address as Reply-To so the office can answer the enquiry
directly. The mail opens with a **Client details** block (petrol pump, mobile number,
email ID, site address, SAP code) and then the estimate, so the office has the phone
number and email of the enquiry right at the top. A failed send is retried when the visitor submits. The visitor still gets the
download PDF button after submitting, built in the browser as before. The endpoint has a
honeypot field and re-checks the mobile and email server-side.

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

## Live site stream + verified project video details

Admin panel `/admin` has two new sections:

- **Live & videos** — paste the YouTube live link (watch, youtu.be or channel `/live` URL), add a public title, location and description, then "Go live". While live, the stream appears in a dark live band on the home page and the portfolio page, and on `/live` with a Full screen button that shows only the video. Going live with a new link archives the previous stream automatically; the site player reports when a stream ends, and the scheduled workflow "Archive ended live streams" checks every 5 minutes as a backup. "End live & move to portfolio" ends it manually.
- **Project videos** — every ended stream lands here automatically as a portfolio video (the three earlier site videos are seeded too). "Add old video" adds any other YouTube video. Each video can carry client details, deep material details (rows for material, specification/grade, brand, qty, unit, remarks plus free material notes) and worker names only. "Details" edits any video.
- **Verified clients** — visitor emails from the site's "View client & material details" form arrive here as pending. Only emails verified in this section can see client, material and worker details; the check is done on the server and public responses never include those fields.

Backend: Base44 app `superagent-d754d803.base44.app`, function `showcaseApi`, entities `ShowcaseVideo` and `VerifiedClient`. Admin actions are authorised with the existing admin panel token. Front-end: `theme/showcase.js`, `theme/showcase.css`, `live/index.html`, `admin/showcase-admin.js`.

### Material in transit (load → unload)

Each video's details can also carry transit rows: material, loaded from (pickup), destination (unload), vehicle no., transporter / driver, dispatch date, expected arrival, status and route / other info, plus a transit notes field for anything else. Admin: Project videos → Details → "Material in transit". On the site these rows appear in the same verified-email-only details modal under "Material in transit (load → unload)".
