# standardpetro

Deployable snapshot of the live Standard Petro India site at https://standardpetro.in,
taken on 2026-12-21 and connected to this repository.

## What is in here

| Path | What it is |
| --- | --- |
| `index.html` | The app entry point exactly as the live site serves it |
| `404.html` | Copy of `index.html`, so a static host serves the app on deep links instead of a 404 |
| `assets/index-*.js` | The bundled application build (React SPA) |
| `assets/index-*.css` | The bundled stylesheet |
| `logo.png` | Site icon / Open Graph image |
| `robots.txt` | Crawl rules, including the sitemap reference |
| `sitemap.xml` | The 15 URLs the live site currently advertises |

This is the built output, not the original source tree. The source that produced it is
not in this repository yet. Once the source is pushed here, `assets/` becomes a build
artifact and this note should be replaced with build instructions.

## Routes

The live sitemap lists `/`, `/about`, `/services`, `/portfolio`, `/blog`, `/contact`,
`/team`, `/career`, `/channel-partner`, `/quotation` and the portfolio and blog detail
pages. All of them are client-side routes of the same SPA, which is why any host
serving this snapshot needs the `404.html` fallback (or an equivalent rewrite to
`index.html`).

## Deploying from this repo

Hostinger (current host, hPanel) can pull this repository directly:

1. hPanel, Advanced, GIT. Create a repository, pick "GitHub", authorise, choose
   `standardpetroin-netizen/standardpetro`, branch `main`.
2. Set the install path to the website's document root, for example
   `/home/uXXXXXX/domains/standardpetro.in/public_html`.
3. Deploy, then confirm `https://standardpetro.in/` still returns 200 and that
   `/blog` and `/contact` render (deep-link check proves the fallback works).

Because the site is a single-page app, make sure the host keeps the
`404 -> index.html` rewrite, otherwise every route except `/` returns a 404 to Google.

## SEO notes

- `robots.txt` carries `Content-Signal: search=yes, ai-train=no` and points at
  `/sitemap.xml`; keep both when the source moves in.
- Every route in `sitemap.xml` should keep returning real HTML to crawlers. A snapshot
  deploy keeps the current behaviour; nothing here changes it.
