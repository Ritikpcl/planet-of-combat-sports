// The gym behind the public pages: starts the 3D scene and ties it to scroll, drag, fees and the join form.
// The page works without it. When 3D can't run, a still picture stays behind the content.
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], root = document.documentElement;
const atDesk = () => location.hash === '#desk';
// which gear and moves suit a class or discipline
const MOVES = [[/silat/i, 'Pencak Silat'], [/mma|mixed|wrest|grappl|jitsu|judo|mat\b/i, 'MMA'], [/kick|muay|thai/i, 'Kickboxing']], movesFor = n => (MOVES.find(m => m[0].test(n)) || [0, 'Boxing'])[1];
let gym = null, refresh = () => {}, pick = { name: 'Kickboxing' };

function mark() {
  $$('[data-moves]').forEach(b => b.setAttribute('aria-pressed', b.dataset.moves === pick.name));
}
function show(name) {
  const again = movesFor(name) === movesFor(pick.name); pick = { name }; mark();
  if (!gym) return; if (again) gym.again(); gym.setStyle(movesFor(name)).then(() => refresh()).catch(() => {});
}
let typed = false; $('#jform').addEventListener('input', () => { typed = true; }); $('#jform').addEventListener('reset', () => { typed = false; });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-moves]'); if (!b) return; show(b.dataset.moves);
  const s = $('#j_disc'); if (!typed && [...s.options].some(o => o.value === b.dataset.moves)) { s.value = b.dataset.moves; document.dispatchEvent(new Event('pcs:pick')); }
});
$('#j_disc').addEventListener('change', e => show(e.target.value));
document.addEventListener('pcs:drawn', mark); mark();

// ---- where the reader is, as a number the camera understands (0 home, 1 schedule, 2 fees, 3 join, 4 contact)
const parts = ['top', 'schedule', 'fees', 'join', 'location'].map(i => document.getElementById(i)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let tops = [], vh = innerHeight;
const measure = () => { vh = innerHeight; tops = parts.map(s => s.offsetTop); };
function where() { let p = 0; const y = scrollY; for (let i = 1; i < tops.length; i++) { const a = tops[i] - vh * .92, b = tops[i] - vh * .12, t = (y - a) / (b - a); if (t >= 1) p = i; else { if (t > 0) p = i - 1 + t; break; } } return calm ? Math.round(p) : p; }
function onScroll() { if (atDesk()) return; root.classList.toggle('down', scrollY > vh * .5); const p = where(), k = Math.round(p); gym?.scroll(p); $$('.top nav a').forEach(a => a.classList.toggle('on', k > 0 && a.hash === '#' + parts[k].id)); refresh(); }
addEventListener('scroll', onScroll, { passive: true }); new ResizeObserver(() => { measure(); onScroll(); }).observe($('main')); measure(); onScroll();

// ---- drag on empty space to walk round the fighter; the pointer turns his head and tilts the panels
let drag = null, back = 0, tv = null; const free = t => t.closest && !t.closest('.slab,.ground,.today,.notices,a,button,input,select,header');
addEventListener('pointerdown', e => { if (e.button || atDesk() || !free(e.target)) return; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), far: false, tv: !!tv?.hit(e.clientX, e.clientY), touch: e.pointerType === 'touch' }; });
addEventListener('pointermove', e => {
  if (atDesk()) return; const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
  if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 9) drag.far = true;
  if (!drag && e.pointerType === 'mouse') root.classList.toggle('ontv', !!tv && !!free(e.target) && tv.hit(e.clientX, e.clientY));
  // a small wobble while tapping the screen isn't a walk round the fighter
  if (drag && (drag.far || !drag.tv)) { gym?.orbit(e.clientX - drag.x, drag.touch ? 0 : e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; getSelection()?.removeAllRanges(); refresh(); }
  if (e.pointerType === 'mouse' && !calm) { gym?.point(x, y); root.style.setProperty('--rx', (x * 2.2).toFixed(2) + 'deg'); root.style.setProperty('--ry', (-y * 1.8).toFixed(2) + 'deg'); }
}, { passive: true });
const drop = () => { if (!drag) return; drag = null; clearTimeout(back); back = setTimeout(() => { gym?.settle(); refresh(); }, 2600); }; addEventListener('pointerup', e => { const d = drag; drop(); if (d?.tv && !d.far && performance.now() - d.at < 700) tv?.set(!tv.on, true); }); addEventListener('pointercancel', drop);

// ---- start the gym, once, when the public site is on screen
const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 760; let begun = false;
async function start() {
  const here = n => new URL(n === 'logo.jpg' ? '../logo.jpg' : n, import.meta.url), THREE = await import('three'), { createScene } = await import('./scene.js'), bar = $('.bar i'); let got = 0;
  const get = async (n, how) => { const r = await fetch(here(n)); if (!r.ok) throw Error(n); const v = await r[how](); bar.style.transform = `scaleX(${Math.min(.95, ++got / 20)})`; return v; };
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
    if (!gym) return; requestAnimationFrame(loop); if (document.hidden || atDesk()) { if (last) g.screen.pause(); last = 0; return; }
    const dt = last ? (t - last) / 1000 : .016; last = t; g.update(dt); if (++c % skip === 0) g.render(); if (c % 3 === 0) tv?.place();
    if (dt < .3) { sum += dt; n++; } if (n === 45) { const f = sum / n; if (f > .026) { if (dpr > .85) { dpr = Math.max(.8, dpr * .82); fit(true); } else if (f > .042) skip = 2; } sum = n = 0; }
  };
  requestAnimationFrame(loop); (window.requestIdleCallback || setTimeout)(() => g.more().catch(() => {}).then(() => screenSwitch(g)));
}
// A short silent film for the screen on the wall. The logo shows until a visitor taps the screen;
// then the film plays between showings of the logo until the next tap. It's fetched only when asked for, and the choice is kept on this device.
function screenSwitch(g) {
  const KEY = 'pcs-film', box = $('#gym').parentElement, v = document.createElement('video'); if (!v.canPlayType('video/mp4; codecs="avc1.4d401f"')) return;
  let kept = null, asked = false, ready = false; try { kept = localStorage.getItem(KEY); } catch {}
  v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.className = 'film';
  const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'tvsw'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', 'Play the video on the gym screen'); sw.style.visibility = 'hidden';
  const say = (on, busy = false) => { tv.on = on; sw.setAttribute('aria-checked', on); sw.setAttribute('aria-busy', busy); };
  const get = () => { if (asked) return; asked = true; if (tv.on) say(true, true);
    fetch(new URL(phone ? 'win_s.mp4' : 'win.mp4', import.meta.url)).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { v.src = URL.createObjectURL(b); $('#gym').after(v); ready = true; g.screen.load(v); if (tv.on) say(true); }).catch(() => { asked = false; g.screen.auto(false); say(false); }); };
  // the last slide: drawn here so the handle comes from config.js, with a real link laid over it while it shows
  const page = $('#instaLink'), link = document.createElement('a'); let shut = 0, open = 0, shown = false;
  if (page && !page.hidden) {
    link.className = 'tvlink'; link.href = page.href; link.target = '_blank'; link.rel = 'noopener'; link.hidden = true; link.setAttribute('aria-label', 'Follow us on Instagram, opens in a new tab');
    const c = document.createElement('canvas'); c.width = 1024; c.height = 830; const paint = () => slide(c, page.dataset.handle);
    Promise.all(['800 120px Saira', '700 60px Manrope'].map(f => document.fonts.load(f))).catch(() => {}).then(() => { paint(); g.screen.card(c); });
    // the first moment of the slide still counts as a tap on the film, so stopping it never opens another page
    g.screen.slide = on => { clearTimeout(open); shown = false; if (on) open = setTimeout(() => { shown = true; tv?.place(); }, 350); else { shut = performance.now() + 500; if (document.activeElement === link) sw.focus({ preventScroll: true }); link.hidden = true; } };
    // the slide waits for a press that has already begun, and for a reader on the keyboard
    let press = 0; link.addEventListener('pointerdown', () => { press = performance.now() + 1500; }); for (const e of ['click', 'pointercancel']) link.addEventListener(e, () => { press = 0; });
    g.screen.stay = () => !link.hidden && (performance.now() < press || link.matches(':focus-visible'));
  }
  v.addEventListener('error', () => { g.screen.auto(false); sw.hidden = true; root.classList.remove('ontv'); tv = null; });
  const rect = () => { const q = g.screen.rect(), b = box.getBoundingClientRect(); return q && { l: b.left + q.l * b.width, r: b.left + q.r * b.width, t: b.top + q.t * b.height, b: b.top + q.b * b.height }; };
  tv = { on: false, hit(x, y) { const q = rect(); return !!q && x > q.l - 4 && x < q.r + 10 && y > q.t - 4 && y < q.b + 14; },
    set(on, tapped) { if (tapped && performance.now() < shut) return; say(on, on && asked && !ready); g.screen.auto(on, on); if (on) get(); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} },
    // the keyboard's button lies over the screen, unseen until it has the focus
    place() { const q = rect(), W = innerWidth, H = innerHeight, busy = () => [...$$('.top,.slab,.ground,.idcard,.notices,.lead > *')].map(e => e.getBoundingClientRect()).filter(o => o.width && o.bottom > 0 && o.top < H);
      const all = q ? busy() : [], over = (l, t, r, b) => all.some(o => l < o.right && r > o.left && t < o.bottom && b > o.top), x = q && (q.l + q.r) / 2, y = q && (q.t + q.b) / 2, at = !!q && x > 0 && x < W && y > 0 && y < H && !over(x - 4, y - 4, x + 4, y + 4);
      if (at) { sw.style.transform = `translate(${q.l.toFixed(1)}px,${q.t.toFixed(1)}px)`; sw.style.width = (q.r - q.l).toFixed(1) + 'px'; sw.style.height = (q.b - q.t).toFixed(1) + 'px'; }
      if (link.href) { const up = shown && !!q; if (link.hidden === up) link.hidden = !up; if (up) { link.style.transform = `translate(${q.l.toFixed(1)}px,${q.t.toFixed(1)}px)`; link.style.width = (q.r - q.l).toFixed(1) + 'px'; link.style.height = (q.b - q.t).toFixed(1) + 'px'; } }
      sw.style.visibility = at ? '' : 'hidden'; } };
  g.screen.blocked = () => say(false); g.screen.playing = () => { if (tv?.on) say(true); };
  sw.onclick = () => tv?.set(!tv.on); $('#siteView').append(sw, link); say(false);
  if (kept === 'on' && !navigator.connection?.saveData) { say(true); g.screen.auto(true); get(); }
}
function slide(c, handle) {
  const x = c.getContext('2d'), W = c.width, H = c.height, fit = (text, font, size, room) => { do x.font = font(size); while (x.measureText(text).width > room && (size -= 2) > 20); return size; };
  x.fillStyle = '#0c0c0e'; x.fillRect(0, 0, W, H); x.fillStyle = '#c20f18'; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * .70); x.lineTo(W, H * .55); x.lineTo(W, H); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; const big = s => `800 ${s}px Saira, sans-serif`, small = s => `700 ${s}px Manrope, sans-serif`;
  fit('Follow us on', big, 130, W * .86); x.fillText('Follow us on', W / 2, 172); fit('Instagram', big, 220, W * .93); x.fillText('Instagram', W / 2, 364);
  const s = fit('@' + handle, small, 120, W * .93); x.fillText('@' + handle, W / 2, 566 + s * .3);
  // a plain arrow out of a box: this opens another page
  x.font = small(88); const w = x.measureText('Tap to open').width, l = (W - w - 104) / 2, y = 748; x.textAlign = 'left'; x.fillText('Tap to open', l, y); x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; const a = l + w + 30, b = y - 64; x.translate(a, b); x.scale(1.5, 1.5); x.translate(-a, -b);
  x.beginPath(); x.moveTo(a + 18, b + 6); x.lineTo(a, b + 6); x.lineTo(a, b + 46); x.lineTo(a + 40, b + 46); x.lineTo(a + 40, b + 28); x.moveTo(a + 20, b + 26); x.lineTo(a + 46, b); x.moveTo(a + 28, b); x.lineTo(a + 46, b); x.lineTo(a + 46, b + 18); x.stroke();
}
const begin = () => { if (!begun && !atDesk()) { begun = true; start().catch(e => { console.warn('3D view off:', e.message); root.classList.add('flat'); }); } };
document.addEventListener('pcs:view', () => { measure(); onScroll(); begin(); });
if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
