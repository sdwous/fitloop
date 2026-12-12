// FitLoop server — zero dependencies, Node 18+.
// The Clothsy API key lives ONLY here (env CLOTHSY_API_KEY or .env.local, mode 600).
// It is never sent to the browser. Without a key the app runs in clearly-labelled MOCK mode.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const PORT = process.env.PORT || 4173;
const API = 'https://api.clothsyai.fabricvton.com/api/v1';

function loadKey() {
  if (process.env.CLOTHSY_API_KEY) return process.env.CLOTHSY_API_KEY.trim();
  try {
    const txt = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
    const m = txt.match(/^\s*CLOTHSY_API_KEY\s*=\s*"?([^"\n]+)"?\s*$/m);
    if (m) return m[1].trim();
  } catch {}
  return '';
}
const KEY = loadKey();
const MODE = KEY ? 'live' : 'mock';

const GARMENTS = {
  'batik-shirt': 'Batik mega-mendung shirt', 'denim-jacket': 'Cropped denim jacket',
  'linen-dress': 'Linen summer dress', 'sage-hoodie': 'Sage oversized hoodie',
  'striped-tee': 'Striped cotton t-shirt', 'check-shirt': 'Checked flannel shirt',
};
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.ico': 'image/x-icon', '.md': 'text/markdown' };

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > 12; // mirror Clothsy: 12 try-on starts / minute / account
}
function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req, limit = 7 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > limit) { reject(Object.assign(new Error('Body too large'), { code: 'IMAGE_TOO_LARGE', status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function dataUrlToBuf(s) {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(s || '');
  if (!m) throw Object.assign(new Error('Image must be JPEG or PNG.'), { code: 'UNSUPPORTED_IMAGE', status: 400 });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 4 * 1024 * 1024) throw Object.assign(new Error('Image larger than 4 MB. Resize to about 1600 px.'), { code: 'IMAGE_TOO_LARGE', status: 413 });
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8, isPng = buf[0] === 0x89 && buf[1] === 0x50;
  if (!isJpeg && !isPng) throw Object.assign(new Error('Image bytes are not JPEG/PNG.'), { code: 'UNSUPPORTED_IMAGE', status: 400 });
  return { buf, type: isJpeg ? 'image/jpeg' : 'image/png', ext: isJpeg ? 'jpg' : 'png' };
}
async function clothsy(pathname, opts = {}) {
  const r = await fetch(API + pathname, { ...opts, headers: { Authorization: `Bearer ${KEY}`, ...(opts.headers || {}) } });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(j.error || `Clothsy HTTP ${r.status}`),
    { code: j.code || 'INTERNAL_ERROR', status: r.status, retryAfter: r.headers.get('retry-after') });
  return j;
}
async function uploadImage({ buf, type, ext }) {
  const fd = new FormData();
  fd.append('file', new Blob([buf], { type }), `image.${ext}`);
  return clothsy('/images', { method: 'POST', body: fd }); // {id, expiresAt} — free, reusable 24h
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function runTryOn({ person, garment, title }) {
  const [p, g] = [await uploadImage(person), await uploadImage(garment)];
  const idem = crypto.randomUUID();
  const created = await clothsy('/tryons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem },
    body: JSON.stringify({ personImageId: p.id, garmentImageId: g.id, title: String(title || '').slice(0, 120), consent: true }),
  });
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    await sleep(2500);
    const t = await clothsy(`/tryons/${encodeURIComponent(created.id)}`);
    if (t.status === 'success') return { id: t.id, resultUrl: t.resultUrl };
    if (t.status === 'failed') throw Object.assign(new Error(t.message || 'That try-on did not finish. Your credit has been returned.'), { code: 'TRYON_FAILED', status: 422 });
  }
  throw Object.assign(new Error('Try-on is taking longer than usual. Please retry — the same credit is not charged twice.'), { code: 'TIMEOUT', status: 504 });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/health') return send(res, 200, { ok: true, mode: MODE, api: 'Clothsy AI try-on API v1' });
    if (url.pathname === '/api/credits') {
      if (!KEY) return send(res, 200, { mode: 'mock', credits: null, note: 'No CLOTHSY_API_KEY configured yet — mock previews only.' });
      const a = await clothsy('/account');
      return send(res, 200, { mode: 'live', credits: a.credits, scope: a.scope });
    }
    if (url.pathname === '/api/tryon' && req.method === 'POST') {
      if (rateLimited(req.socket.remoteAddress || '?'))
        return send(res, 429, { error: 'Too many try-ons in a minute. Wait a few seconds and retry.', code: 'RATE_LIMITED' });
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      if (body.consent !== true || body.adult !== true)
        return send(res, 403, { error: 'Consent required: the person in the photo must be an adult who agreed to this try-on.', code: 'CONSENT_REQUIRED' });
      const person = body.personSample
        ? { buf: fs.readFileSync(path.join(PUB, 'sample-person.png')), type: 'image/png', ext: 'png' }
        : dataUrlToBuf(body.personDataUrl);
      let garment, title = body.title;
      if (body.garmentId && GARMENTS[body.garmentId]) {
        garment = { buf: fs.readFileSync(path.join(PUB, 'garments', body.garmentId + '.png')), type: 'image/png', ext: 'png' };
        title = title || GARMENTS[body.garmentId];
      } else garment = dataUrlToBuf(body.garmentDataUrl);
      if (!KEY) return send(res, 200, { mode: 'mock', title,
        note: 'MOCK preview generated locally in your browser. Add CLOTHSY_API_KEY on the server to get a real Clothsy AI try-on.' });
      const t0 = Date.now();
      const out = await runTryOn({ person, garment, title });
      let credits = null; try { credits = (await clothsy('/account')).credits; } catch {}
      return send(res, 200, { mode: 'live', title, ...out, credits, seconds: Math.round((Date.now() - t0) / 1000),
        aiLabel: 'AI-generated try-on preview made with Clothsy AI. Fit, colour and drape may differ from the real garment.' });
    }
    // static
    let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(PUB, p));
    if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
      { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    send(res, e.status || 500, { error: e.message || 'Internal error', code: e.code || 'INTERNAL_ERROR', retryAfter: e.retryAfter || undefined });
  }
});
server.listen(PORT, () => console.log(`FitLoop on http://localhost:${PORT}  mode=${MODE}${KEY ? ' (Clothsy key loaded, not shown)' : ' (no key — mock previews)'}`));
