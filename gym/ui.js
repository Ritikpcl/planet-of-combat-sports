// The gym behind the public pages: starts the 3D scene and ties it to scroll, drag, classes, fees and the join form.
// The page works without it. When 3D can't run, a still picture stays behind the content.
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], root = document.documentElement;
const atDesk = () => location.hash === '#desk';
// which gear and moves suit a class or discipline
const MOVES = [[/silat/i, 'Pencak Silat'], [/mma|mixed|wrest|grappl|jitsu|judo|mat\b/i, 'MMA'], [/kick|muay|thai/i, 'Kickboxing']], movesFor = n => (MOVES.find(m => m[0].test(n)) || [0, 'Boxing'])[1];
let gym = null, refresh = () => {}, pick = { name: 'Kickboxing', by: 'style' };

function mark() {
  $$('[data-moves]').forEach(b => { const k = b.dataset.pick; b.setAttribute('aria-pressed', k === 'class' ? pick.by === 'class' && b === pick.el : b.dataset.moves === pick.name); });
}
function show(name, by, el) {
  const again = movesFor(name) === movesFor(pick.name); pick = { name, by, el }; mark();
  if (!gym) return; if (again) gym.again(); gym.setStyle(movesFor(name)).then(() => refresh()).catch(() => {});
}
let typed = false; $('#jform').addEventListener('input', () => { typed = true; }); $('#jform').addEventListener('reset', () => { typed = false; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-moves]'); if (!b) return; show(b.dataset.moves, b.dataset.pick, b);
  const s = $('#j_disc'); if (!typed && [...s.options].some(o => o.value === b.dataset.moves)) { s.value = b.dataset.moves; document.dispatchEvent(new Event('pcs:pick')); }
});
$('#j_disc').addEventListener('change', e => show(e.target.value, 'join'));
document.addEventListener('pcs:drawn', () => { if (pick.by === 'class' && !document.contains(pick.el)) pick.by = 'none'; mark(); }); mark();

// ---- where the reader is, as a number the camera understands (0 home, 1 schedule, 2 fees, 3 join, 4 contact)
const parts = ['top', 'schedule', 'fees', 'join', 'location'].map(i => document.getElementById(i)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let tops = [], vh = innerHeight;
const measure = () => { vh = innerHeight; tops = parts.map(s => s.offsetTop); };
function where() { let p = 0; const y = scrollY; for (let i = 1; i < tops.length; i++) { const a = tops[i] - vh * .92, b = tops[i] - vh * .12, t = (y - a) / (b - a); if (t >= 1) p = i; else { if (t > 0) p = i - 1 + t; break; } } return calm ? Math.round(p) : p; }
function onScroll() { if (atDesk()) return; root.classList.toggle('down', scrollY > vh * .5); const p = where(), k = Math.round(p); gym?.scroll(p); $$('.top nav a').forEach(a => a.classList.toggle('on', k > 0 && a.hash === '#' + parts[k].id)); refresh(); }
addEventListener('scroll', onScroll, { passive: true }); new ResizeObserver(() => { measure(); onScroll(); }).observe($('main')); measure(); onScroll();

// ---- drag on empty space to walk round the fighter; the pointer turns his head and tilts the panels
let drag = null, back = 0; const free = t => t.closest && !t.closest('.slab,.ground,.today,.notices,a,button,input,select,header');
addEventListener('pointerdown', e => { if (e.button || atDesk() || !free(e.target)) return; drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; });
addEventListener('pointermove', e => {
  if (atDesk()) return; const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
  if (drag) { gym?.orbit(e.clientX - drag.x, drag.touch ? 0 : e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; getSelection()?.removeAllRanges(); refresh(); }
  if (e.pointerType === 'mouse' && !calm) { gym?.point(x, y); root.style.setProperty('--rx', (x * 2.2).toFixed(2) + 'deg'); root.style.setProperty('--ry', (-y * 1.8).toFixed(2) + 'deg'); }
}, { passive: true });
const drop = () => { if (!drag) return; drag = null; clearTimeout(back); back = setTimeout(() => { gym?.settle(); refresh(); }, 2600); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

// ---- start the gym, once, when the public site is on screen
const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 760; let begun = false;
async function start() {
  const here = n => new URL(n === 'logo.jpg' ? '../logo.jpg' : n, import.meta.url), THREE = await import('three'), { createScene } = await import('./scene.js'), bar = $('.bar i'); let got = 0;
  const get = async (n, how) => { const r = await fetch(here(n)); if (!r.ok) throw Error(n); const v = await r[how](); bar.style.transform = `scaleX(${Math.min(.95, ++got / 19)})`; return v; };
  const load = { json: n => get(n, 'json'), bytes: n => get(n, 'arrayBuffer'), texture: async n => { const b = await get(n, 'blob'), t = new THREE.Texture(await createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; return t; } };
  const canvas = $('#gym'), box = canvas.parentElement, lead = $('.lead'), g = await createScene({ canvas, load, high: !phone, still: calm, onProgress: v => { if (v === 1) bar.style.transform = 'none'; } });
  let dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2), key = '';
  // the letters fill the space between the header and the words below them
  const fit = force => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const room = { top: ($('.top').offsetHeight + (w > h ? 10 : 26)) / h, left: -1 + 2 * (lead.offsetLeft + w * .012) / w, bottom: Math.min(.92, (lead.offsetTop + parts[0].offsetTop - 26) / h) }, k = [w, h, Math.round(room.bottom * 200)].join(); if (!force && k === key) return; key = k; g.resize(w, h, dpr, room); refresh(); };
  fit(); gym = g; g.jump(where()); await g.setStyle(movesFor(pick.name));
  g.update(.016); g.render(); root.classList.add('live'); const ro = new ResizeObserver(() => fit()); ro.observe(box); ro.observe(lead);
  canvas.addEventListener('webglcontextlost', () => { gym = null; root.classList.remove('live'); root.classList.add('flat'); });
  if (calm) { refresh = () => { g.update(.016); g.render(); }; refresh(); return; }
  // a slow screen gets fewer pixels, then fewer frames, never a slow-motion fighter
  let last = 0, sum = 0, n = 0, skip = 1, c = 0;
  const loop = t => {
    if (!gym) return; requestAnimationFrame(loop); if (document.hidden || atDesk()) { last = 0; return; }
    const dt = last ? (t - last) / 1000 : .016; last = t; g.update(dt); if (++c % skip === 0) g.render();
    if (dt < .3) { sum += dt; n++; } if (n === 45) { const f = sum / n; if (f > .026) { if (dpr > .85) { dpr = Math.max(.8, dpr * .82); fit(true); } else if (f > .042) skip = 2; } sum = n = 0; }
  };
  requestAnimationFrame(loop); (window.requestIdleCallback || setTimeout)(() => g.more().catch(() => {}));
}
const begin = () => { if (!begun && !atDesk()) { begun = true; start().catch(e => { console.warn('3D view off:', e.message); root.classList.add('flat'); }); } };
document.addEventListener('pcs:view', () => { measure(); onScroll(); begin(); });
if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
