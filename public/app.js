'use strict';
const $ = s => document.querySelector(s);
const CATALOG = [
  { id: 'batik-shirt', name: 'Batik Mega-Mendung Shirt', price: 49, cat: 'top heritage', note: 'Hand-drawn motif · cotton' },
  { id: 'denim-jacket', name: 'Cropped Denim Jacket', price: 79, cat: 'outer', note: 'Rigid denim · sizes XS–XXL' },
  { id: 'linen-dress', name: 'Linen Summer Dress', price: 89, cat: 'dress', note: 'Breathable linen blend' },
  { id: 'sage-hoodie', name: 'Sage Oversized Hoodie', price: 59, cat: 'top outer', note: 'Brushed fleece' },
  { id: 'striped-tee', name: 'Striped Cotton Tee', price: 29, cat: 'top', note: 'Everyday essential' },
  { id: 'check-shirt', name: 'Checked Flannel Shirt', price: 45, cat: 'top', note: 'Soft brushed flannel' },
];
let personDataUrl = null, personSample = false, ownGarment = null;
const selected = new Set(['batik-shirt']);
let mode = 'mock';

/* ---------- mode / credits ---------- */
fetch('/api/credits').then(r => r.json()).then(j => {
  mode = j.mode;
  const b = $('#modeBadge');
  if (mode === 'live') { b.textContent = `● Clothsy API live · ${j.credits} credits`; b.classList.remove('warn');
    $('#creditLine').textContent = `Connected to the Clothsy AI try-on API. Credits remaining: ${j.credits} (1 per finished try-on, failures refunded).`;
    $('#footMode').textContent = 'Live Clothsy API mode.';
  } else { b.textContent = '● Mock preview mode — API key pending';
    $('#creditLine').textContent = 'No Clothsy API key is configured on the server yet, so previews below are local mock composites, clearly watermarked. Add CLOTHSY_API_KEY server-side and the same flow returns real Clothsy try-ons — no code change.';
    $('#footMode').textContent = 'Mock mode until the hackathon API key arrives.'; }
}).catch(() => { $('#modeBadge').textContent = 'API status unknown'; });

/* ---------- catalog ---------- */
function renderCatalog(filter = 'all') {
  $('#catalog').innerHTML = CATALOG.filter(g => filter === 'all' || g.cat.includes(filter)).map(g => `
    <button type="button" class="card ${selected.has(g.id) ? 'sel' : ''}" data-id="${g.id}" aria-pressed="${selected.has(g.id)}">
      <img src="garments/${g.id}.png" alt="${g.name} product image" loading="lazy">
      <span class="meta"><span class="tick">✓</span><strong>${g.name}</strong>
      <span>$${g.price} · ${g.note}</span></span></button>`).join('');
  document.querySelectorAll('.card').forEach(c => c.onclick = () => {
    const id = c.dataset.id;
    if (selected.has(id)) selected.delete(id);
    else if (selected.size + (ownGarment ? 1 : 0) >= 3) { $('#runStatus').textContent = 'Compare up to 3 garments — deselect one first.'; return; }
    else selected.add(id);
    renderCatalog(filter);
  });
}
renderCatalog();
document.querySelectorAll('.chip').forEach(ch => ch.onclick = () => {
  document.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); ch.classList.add('on');
  renderCatalog(ch.dataset.f);
});

/* ---------- image intake: re-encode to JPEG (strips EXIF/GPS), cap 1600px ---------- */
function fileToJpeg(file) {
  return new Promise((resolve, reject) => {
    if (!/image\/(jpeg|png)/.test(file.type)) return reject(new Error('JPEG or PNG only.'));
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = URL.createObjectURL(file);
  });
}
async function setPerson(file) {
  try { personDataUrl = await fileToJpeg(file); personSample = false;
    $('#personPreview').src = personDataUrl;
    $('#personCap').textContent = 'Your photo (re-encoded locally, metadata stripped). It is only sent when you run a try-on.';
    $('#dropText').innerHTML = 'Photo ready ✓ — click to replace';
  } catch (e) { $('#runStatus').textContent = e.message; }
}
$('#personFile').onchange = e => e.target.files[0] && setPerson(e.target.files[0]);
const drop = $('#drop');
['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => e.dataTransfer.files[0] && setPerson(e.dataTransfer.files[0]));
$('#useSample').onclick = () => { personSample = true; personDataUrl = null;
  $('#personPreview').src = 'sample-person.png';
  $('#personCap').textContent = 'Sample illustration (not a real person) — for trying the flow without a photo.';
  $('#consent').checked = true; };
$('#clearPhoto').onclick = () => { personDataUrl = null; personSample = false;
  $('#personPreview').removeAttribute('src'); $('#personCap').textContent = 'No photo yet'; };
$('#garmentFile').onchange = async e => {
  if (!e.target.files[0]) return;
  try { ownGarment = { dataUrl: await fileToJpeg(e.target.files[0]), name: 'Your garment' };
    $('#runStatus').textContent = 'Your garment added to the comparison.'; }
  catch (err) { $('#runStatus').textContent = err.message; }
};

/* ---------- fit profile ---------- */
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
function fitAdvice() {
  const i = SIZES.indexOf($('#usual').value);
  const shift = Number($('#between').value) + Number($('#pref').value);
  const rec = SIZES[Math.max(0, Math.min(SIZES.length - 1, i + Math.sign(shift)))];
  const h = Number($('#height').value) || 168;
  const length = h < 160 ? 'petite/short length' : h > 178 ? 'long length' : 'regular length';
  const risk = shift === 0 ? 'low' : 'medium — you are between sizes, which is exactly where try-on + this size call helps most';
  $('#fitOut').textContent = `Recommended: size ${rec}, ${length}. Return risk: ${risk}.`;
  return { rec, length, risk };
}
['height', 'usual', 'between', 'pref'].forEach(id => $('#' + id).addEventListener('input', fitAdvice));
fitAdvice();

/* ---------- impact calculator ---------- */
function impact() {
  const o = +$('#orders').value || 0, r = (+$('#rrate').value || 0) / 100,
        c = +$('#rcost').value || 0, a = (+$('#avoid').value || 0) / 100;
  const avoided = Math.round(o * r * a);
  $('#impactOut').textContent =
    `≈ ${avoided.toLocaleString()} returns avoided/month · $${(avoided * c).toLocaleString()} saved/month ` +
    `($${(avoided * c * 12).toLocaleString()}/year) · ≈ ${(avoided * 2.5 / 1000).toFixed(1)} t CO₂/month not shipped back and forth.`;
}
['orders', 'rrate', 'rcost', 'avoid'].forEach(id => $('#' + id).addEventListener('input', impact));
impact();

/* ---------- mock composite (honest, watermarked) ---------- */
function mockComposite(garmentSrc) {
  return new Promise(resolve => {
    const person = new Image(), garment = new Image();
    person.onload = () => { garment.onload = () => {
      const c = document.createElement('canvas'); c.width = 720; c.height = 880;
      const x = c.getContext('2d');
      x.drawImage(person, 0, 0, 720, 880);
      x.globalAlpha = 0.88;
      x.drawImage(garment, 110, 190, 500, 610); // torso overlay approximation
      x.globalAlpha = 1;
      x.fillStyle = 'rgba(180,83,9,.92)'; x.fillRect(0, 820, 720, 60);
      x.fillStyle = '#fff'; x.font = 'bold 30px system-ui'; x.textAlign = 'center';
      x.fillText('MOCK PREVIEW — not a Clothsy AI result', 360, 860);
      resolve(c.toDataURL('image/jpeg', 0.9));
    }; garment.src = garmentSrc; };
    person.src = personSample ? 'sample-person.png' : personDataUrl;
  });
}

/* ---------- run try-ons (queue, one at a time — respects 12/min) ---------- */
$('#run').onclick = async () => {
  const status = $('#runStatus'), box = $('#results');
  if (!personDataUrl && !personSample) { status.textContent = 'Add your photo (or use the sample) first.'; return; }
  if (!$('#consent').checked) { status.textContent = 'Please confirm adult + consent first.'; return; }
  const jobs = [...selected].map(id => ({ garmentId: id, name: CATALOG.find(g => g.id === id).name, src: `garments/${id}.png` }));
  if (ownGarment) jobs.push({ garmentDataUrl: ownGarment.dataUrl, name: ownGarment.name, src: ownGarment.dataUrl });
  if (!jobs.length) { status.textContent = 'Select at least one garment.'; return; }
  $('#run').disabled = true; box.innerHTML = '';
  const fit = fitAdvice();
  for (const [n, job] of jobs.entries()) {
    status.innerHTML = `<span class="spin"></span> Try-on ${n + 1}/${jobs.length}: ${job.name}…`;
    const card = document.createElement('article'); card.className = 'result';
    card.innerHTML = `<h3>${job.name}</h3><p class="muted"><span class="spin"></span> Generating…</p>`;
    box.appendChild(card);
    try {
      const r = await fetch('/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, adult: true, personSample, personDataUrl,
          garmentId: job.garmentId, garmentDataUrl: job.garmentDataUrl, title: job.name }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Try-on failed');
      const after = j.mode === 'live' ? j.resultUrl : await mockComposite(job.src);
      const before = personSample ? 'sample-person.png' : personDataUrl;
      card.innerHTML = `<h3>${job.name}</h3>
        <div class="ba"><img src="${before}" alt="Before: original photo">
          <img class="after" src="${after}" alt="AI-generated try-on of ${job.name}" style="clip-path:inset(0 0 0 50%)">
          <span class="${j.mode === 'live' ? 'liveTag' : 'mockTag'}">${j.mode === 'live' ? 'Clothsy AI try-on' : 'MOCK preview'}</span>
          <input type="range" min="0" max="100" value="50" aria-label="Before after slider"></div>
        <p class="muted">${j.mode === 'live'
          ? `AI-generated try-on preview made with Clothsy AI (${j.seconds}s${j.credits != null ? `, ${j.credits} credits left` : ''}). Fit, colour and drape may differ from the real garment.`
          : 'Local mock composite — the real Clothsy result will replace this once the hackathon API key is configured on the server.'}</p>
        <p><strong>Size call:</strong> ${fit.rec} (${fit.length}) · return risk ${fit.risk.split(' —')[0]}</p>
        <div class="row"><button class="btn" data-save>Save to lookbook</button>
        <a class="btn ghost" href="${after}" download="fitloop-tryon.jpg">Download</a></div>`;
      const slider = card.querySelector('input[type=range]'), afterImg = card.querySelector('.after');
      slider.oninput = () => afterImg.style.clipPath = `inset(0 0 0 ${slider.value}%)`;
      card.querySelector('[data-save]').onclick = ev => {
        const book = JSON.parse(localStorage.getItem('fitloop-lookbook') || '[]');
        book.push({ name: job.name, size: fit.rec, mode: j.mode, at: new Date().toISOString() });
        localStorage.setItem('fitloop-lookbook', JSON.stringify(book));
        ev.target.textContent = `Saved ✓ (${book.length} in lookbook)`;
      };
    } catch (e) {
      card.innerHTML = `<h3>${job.name}</h3><p>⚠ ${e.message}</p>
        <p class="muted">Failed try-ons refund their Clothsy credit automatically — safe to retry.</p>`;
    }
  }
  status.textContent = mode === 'live' ? 'Done — real Clothsy AI results below.' : 'Done — mock previews below (API key pending).';
  $('#run').disabled = false;
};

/* demo deep-link: ?demo=1 loads sample, picks 2 garments, runs (for video/screenshots) */
if (new URLSearchParams(location.search).has('demo')) {
  selected.add('denim-jacket'); renderCatalog();
  $('#useSample').click();
  setTimeout(() => $('#run').click(), 600);
}
