# Homepage and pages API (for the frontend developer)

Base URL: `VITE_API_URL` + `/api/v1`. JSON in, JSON out.
Errors always look like `{ "error": "<code>", "message": "<human text>" }`.

The field names match the frontend mock (`initialHomepageData` in `src/cms/services/mockData.js`) on purpose.
Swapping `getHomepageData()` for a fetch should not change any component markup.

## Public site (no login)

### `GET /public/homepage`
```json
{
  "heroSlides": [
    { "id": "…", "headline1": "Every Cedi Counts.", "headline2": "Every Outcome Matters.",
      "subheadline": "…", "btnText": "Learn About Our Mandate", "btnLink": "/about", "bgImage": "/hero-bg.jpg" }
  ],
  "stats": [ { "id": "…", "label": "Assessments Conducted", "value": "1,245" } ],
  "publicActions": [ { "id": "…", "title": "Report a Concern", "link": "/submit", "description": "…" } ]
}
```
- Note the action tile field is `description` (the mock called it `desc`). `Hero.jsx` and `MandateCards.jsx` need `action.desc` → `action.description`.
- Slide order and tile order are the array order.
- Responses are cached for 60 seconds (`Cache-Control: public, max-age=60`), so a saved change appears within a minute.
- On a database nobody has saved to yet, the API returns the built-in defaults (same text as the mock), so the site is never blank.

### `GET /public/pages`
Published pages only, for menus and cards: `[{ slug, title, summary, heroImage }]` in menu order. No body.

### `GET /public/pages/:slug`
`{ slug, title, summary, body, heroImage, publishedAt, updatedAt }`. `body` is **Markdown**.
Unknown slug and draft page both return `404 { "error": "not_found" }`.

## CMS (Clerk session token required: `Authorization: Bearer <token>`)

All CMS routes need an active, provisioned user (same rules as `/users`). 401 = not signed in, 403 = no access or no permission.

| Call | Permission | Notes |
|---|---|---|
| `GET /homepage` | `content:read` | Same shape as the public one, plus `updatedAt` (`null` = defaults, never saved) |
| `PUT /homepage` | `content:publish` | Replaces the whole homepage. Goes live immediately |
| `GET /pages` | `content:read` | All pages with `status` (`draft`/`published`), `updatedBy`, `updatedAt` |
| `GET /pages/:slug` | `content:read` | One page incl. body |
| `PATCH /pages/:slug` | `content:write` | Any of `title`, `summary`, `body`, `heroImage` (`null` removes it) |
| `POST /pages/:slug/publish` | `content:publish` | 409 `empty_page` if the body is empty |
| `POST /pages/:slug/unpublish` | `content:publish` | Back to draft (public 404) |

### `PUT /homepage` body
Send everything you want to keep. Whatever is not in the body is removed.
```json
{
  "heroSlides": [ { "headline1": "…", "headline2": "…", "subheadline": "…", "btnText": "…", "btnLink": "/about", "bgImage": "/hero-bg.jpg" } ],
  "stats": [ { "label": "…", "value": "…" } ],
  "publicActions": [ { "title": "…", "description": "…", "link": "/submit" } ]
}
```
Do not send `id`s (extra keys are rejected with 400; new ids are issued on every save).

Rules (all returned as `400 validation_error`, message names the field):
- 1 to 8 hero slides, 0 to 8 stats, 0 to 6 action tiles.
- `btnLink` / `link`: a path inside the site only: `/about`, `/about#values`, `/pages/mandate`. No `https://…`, no `?query`. A `/pages/<slug>` link to a page that does not exist returns `400 unknown_page`.
- `bgImage` / `heroImage`: an `https://` URL or a site path like `/hero-bg.jpg`. **Base64 `data:` images are rejected.** The mock editor's upload-to-base64 must go; image upload needs object storage (not built yet, see handover section 11). Until then the editor can take an image URL.
- Text limits: headlines 120, subheadline 500, button text 60, stat label 80, stat value 40, tile title 80, tile description 500.

### Pages
The set of pages is fixed (seeded by the backend). There is no create or delete call. Editing a page that is already published changes the live page at once. Draft pages are never shown publicly.

## Auditing
Every CMS write is recorded in `audit_logs`: `homepage.updated`, `page.updated`, `page.published`, `page.unpublished`.
