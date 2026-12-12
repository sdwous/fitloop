# FitLoop — See it on you before you buy it

A virtual fitting room built for **HackTheFashion Global'26** (track: **Try-On Commerce**) on the
**Clothsy AI try-on API**. Shoppers upload one photo, compare up to three garments on themselves
side by side, and get a size recommendation before checkout — attacking the bracket-ordering
behaviour (buy 3 sizes, return 2) that makes online fashion returns so expensive.

## Features
- **Compare 3 looks in one session** — catalogue garments or your own upload, queued one at a time
  (respects Clothsy's 12 try-on starts/minute).
- **Before/after slider** on every result, with on-screen “AI-generated try-on” labelling.
- **Fit profile → size call** — height, usual size, between-sizes and fit preference produce a
  recommended size + length + return-risk note.
- **Returns impact calculator** for retailers (orders × return rate × cost × avoidance, plus CO₂).
- **Lookbook** — save looks locally; download result images.
- **Privacy by design** — photo re-encoded to JPEG in the browser (EXIF/GPS stripped), adult +
  consent gate enforced in UI *and* on the server, API key server-side only.
- **Honest mock mode** — without a key, previews are local composites watermarked
  “MOCK PREVIEW — not a Clothsy AI result”. Add the key and the identical flow returns real results.

## Clothsy API integration (server.js)
Base `https://api.clothsyai.fabricvton.com/api/v1`, `Authorization: Bearer <key>`:
1. `POST /images` (multipart) — upload shopper photo + garment, get 24 h `img_…` ids (free).
2. `POST /tryons` — `{personImageId, garmentImageId, title, consent:true}` + `Idempotency-Key`
   (UUID per try-on; retries never double-charge).
3. `GET /tryons/{id}` — poll every 2.5 s until `success`/`failed` (failures refund the credit).
4. `GET /account` — credit balance shown in the UI header.
Errors are branched on the stable `code` field (`CONSENT_REQUIRED`, `RATE_LIMITED`,
`INSUFFICIENT_CREDITS`, `PERSON_PHOTO_REJECTED`, …) and surfaced in plain language.

## Run it
Requires Node.js 18+. Zero npm dependencies.
```bash
node server.js            # http://localhost:4173  (mock mode without a key)
# live mode:
cp .env.example .env.local   # put your Clothsy key in .env.local, then:
chmod 600 .env.local
node server.js
npm test                  # smoke tests (mock mode)
```
**Never** put the API key in browser code or a public repo — `.env.local` is git-ignored.

## Responsible use
Adults only, with consent; no minors; results are labelled AI-generated previews (fit/colour/drape
may differ). Catalogue and sample images in `public/` are original illustrations generated for this
project — no third-party photography or trademarks.

## Licence
MIT — see `LICENSE`.
