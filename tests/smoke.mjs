// Smoke test: boots server on a scratch port (no API key => mock mode) and checks the contract.
import { spawn } from 'node:child_process';
const PORT = 4199, base = `http://localhost:${PORT}`;
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT, CLOTHSY_API_KEY: '' }, stdio: 'pipe' });
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!ok) fails++; };
try {
  for (let i = 0; i < 30; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} await wait(300); }
  const health = await (await fetch(base + '/api/health')).json();
  check('health mock mode', health.ok && health.mode === 'mock', JSON.stringify(health));
  const credits = await (await fetch(base + '/api/credits')).json();
  check('credits mock', credits.mode === 'mock' && credits.credits === null);
  const noConsent = await fetch(base + '/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ garmentId: 'batik-shirt', personSample: true }) });
  check('consent enforced 403', noConsent.status === 403 && (await noConsent.json()).code === 'CONSENT_REQUIRED');
  const mock = await fetch(base + '/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consent: true, adult: true, personSample: true, garmentId: 'batik-shirt' }) });
  const mj = await mock.json();
  check('mock tryon labelled', mock.ok && mj.mode === 'mock' && /MOCK/.test(mj.note), JSON.stringify(mj).slice(0, 120));
  const bad = await fetch(base + '/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consent: true, adult: true, personDataUrl: 'data:image/gif;base64,R0lGODlh', garmentId: 'batik-shirt' }) });
  check('non-jpeg/png rejected', bad.status === 400);
  const home = await (await fetch(base + '/')).text();
  check('homepage serves FitLoop', home.includes('FitLoop') && home.includes('Clothsy'));
  const traversal = await fetch(base + '/../server.js');
  check('path traversal blocked', traversal.status === 404);
  const garment = await fetch(base + '/garments/batik-shirt.png');
  check('garment asset serves', garment.ok && garment.headers.get('content-type') === 'image/png');
} finally { srv.kill(); }
console.log(fails ? `${fails} FAILURES` : 'ALL PASS');
process.exit(fails ? 1 : 0);
