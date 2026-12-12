# FitLoop — HackTheFashion Global'26 · Devpost submission (paste-ready)

**Status (12 Dec 2026):** app complete and audited; runs in clearly-labelled mock mode until the
Clothsy API key arrives. Key requested via the official form (100 try-ons/team, emailed ≤96 h per
event page). One form field is still missing — see "Remaining steps" at the bottom. Deadline
target: **1 Jan 2027 05:00 WIB** (31 Dec 2026 17:00 EST, the stricter of the two published times).

---

## Project name
FitLoop — See it on you before you buy it

## Tagline
A virtual fitting room that lets shoppers compare three garments on themselves and get a size
call before checkout, so fewer parcels come back.

## Track
Try-On Commerce

## Description (paste into Devpost "About the project")
Online fashion is guesswork, and guesswork becomes returns. FitLoop puts a fitting room on the
product page. Upload one photo (re-encoded in-browser so camera metadata is stripped), pass an
adult/consent gate, pick up to three garments — including Indonesian batik heritage craft — and
the Clothsy AI try-on API renders each one on you. Results come with a before/after slider,
honest AI labelling, a size recommendation from your fit profile, and a return-risk note. Save
looks to a lookbook, and retailers get a returns-impact calculator (money + CO₂) to see what
avoided returns are worth.

Technically: a zero-dependency Node server holds the key (it never reaches the browser or this
repo). The server uploads shopper + garment photos via `POST /api/v1/images`, starts each try-on
via `POST /api/v1/tryons` with the product title, `consent: true` and an `Idempotency-Key` so a
retry never double-charges a credit, polls `GET /api/v1/tryons/{id}` every 2.5 s until success
(failed try-ons refund the credit), and shows the live credit balance from `GET /api/v1/account`.
Errors are branched on the API's stable `code` field and surfaced in plain language; the queue
respects the 12 try-on starts/minute limit. Consent is enforced in the UI and again on the
server; adults only, no minors.

Built new during the submission period, solo. Catalogue/sample imagery is original illustration
generated for this project — no third-party photography, music, or trademarks. Until the API key
lands, the identical flow runs in a watermarked mock mode ("MOCK PREVIEW — not a Clothsy AI
result"); adding the key switches it live with no code change.

## Built with
Clothsy AI try-on API, Node.js (zero dependencies), vanilla JavaScript, CSS

## Links
- Repository (public, MIT): https://github.com/sdwous/fitloop
- Demo video (1–3 min): _upload pending — file `fitloop-demo.mp4` prepared locally; paste the
  public YouTube/Vimeo URL here after upload_
- Testing access: clone the repo and run `node server.js` → http://localhost:4173
  (mock mode without a key; live mode with `CLOTHSY_API_KEY` in `.env.local`, see README).
  _Hosted testing link to be added after deploy._

## Screenshots
`screenshots/desktop.png`, `screenshots/desktop-demo.png`, `screenshots/mobile.png`
(retake after live try-ons once the key arrives).

## Team
Solo — Widodo Saputro, Demak, Indonesia (independent entrant, team of 1).

---

## Remaining steps (in order)
1. ⛔ Supply team-leader phone number (with +62 country code) → submit the Clothsy API-key form
   (all other 19 required fields are ready; college field = "Independent (not a student)").
   Form: https://forms.gle/2vWGy3oZnfDJRQwv8 — key emailed ≤96 h, 100 try-ons.
2. Join the hackathon on Devpost (account action).
3. Key arrives → save to `.env.local` (chmod 600, never commit) → run 2–3 real try-ons on a
   consented adult photo → retake screenshots → re-record demo video with real results.
4. Upload video publicly (YouTube/Vimeo), paste URL above; deploy hosted testing link.
5. Submit on Devpost before 1 Jan 2027 05:00 WIB.
