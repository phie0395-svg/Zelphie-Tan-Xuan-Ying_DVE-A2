{
  const MODEL_SRC = 'BeoPetHalo.glb'  // keep the .glb next to index.html;
  const DECODER = 'https://cdn.jsdelivr.net/npm/meshoptimizer@0.22.0/meshopt_decoder.js';  // the .glb is meshopt-compressed
  const mv = document.getElementById('mv');
  const rmv = document.getElementById('reveal-mv');
  customElements.whenDefined('model-viewer').then(() => {
    customElements.get('model-viewer').meshoptDecoderLocation = DECODER;
    mv.src = MODEL_SRC;
    rmv.src = MODEL_SRC;
  });

  // ---- Finishes (variant names as in the .glb)
  const COLORS = [
    { variant: 'v1', name: 'Silver',   a: '#e6e8ea', b: '#cdb991' },
    { variant: 'v2', name: 'Copper',   a: '#8e4f33', b: '#d9d9d6' },
    { variant: 'v3', name: 'Graphite', a: '#1c1c1c', b: '#d4d4d2' },
  ];
  const tiles = document.getElementById('tiles');
  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'tile' + (i === 0 ? ' on' : '');
    b.setAttribute('aria-pressed', i === 0);
    b.innerHTML = `<i style="background:linear-gradient(110deg, ${c.a} 0 55%, ${c.b} 55% 100%)"></i>${c.name}`;
    b.onclick = () => {
      mv.variantName = c.variant; rmv.variantName = c.variant;
      document.getElementById('colorName').textContent = c.name;
      tiles.querySelectorAll('.tile').forEach(t => { t.classList.toggle('on', t === b); t.setAttribute('aria-pressed', t === b); });
    };
    tiles.appendChild(b);
  });

  // ---- Hotspots: click to read more
  const hotspots = [...document.querySelectorAll('.Hotspot')];
  hotspots.forEach(h => h.addEventListener('click', e => {
    e.stopPropagation();
    const open = !h.classList.contains('open');
    hotspots.forEach(x => x.classList.remove('open'));
    h.classList.toggle('open', open);
  }));
  mv.addEventListener('click', () => hotspots.forEach(x => x.classList.remove('open')));
  const setOn = (btns, active) => btns.forEach(b => { const on = b === active; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const hsBtns = [...document.querySelectorAll('[data-hotspots]')];
  hsBtns.forEach(b => b.addEventListener('click', () => { mv.classList.toggle('hotspots-off', b.dataset.hotspots === 'hide'); setOn(hsBtns, b); }));

  // ---- Views (the collar opens toward the front)
  const VIEWS = { front: '0deg 62deg 100%', top: '0deg 1deg 100%', side: '90deg 75deg 100%' };
  const viewBtns = [...document.querySelectorAll('[data-view]')];
  viewBtns.forEach(b => b.addEventListener('click', () => { mv.cameraTarget = 'auto auto auto'; mv.cameraOrbit = VIEWS[b.dataset.view]; setOn(viewBtns, b); }));
  mv.addEventListener('camera-change', e => { if (e.detail.source === 'user-interaction') setOn(viewBtns, null); });

  // ---- Animations: play once; hotspots hide while parts are apart
  const animBtns = [...document.querySelectorAll('[data-play]')];
  animBtns.forEach(b => b.addEventListener('click', () => {
    if (!mv.loaded) return;
    mv.animationName = b.dataset.play; mv.currentTime = 0; mv.play({ repetitions: 1 });
  }));
  mv.addEventListener('play', () => {
    animBtns.forEach(b => b.classList.toggle('playing', b.dataset.play === mv.animationName));
    if (mv.animationName === 'updown') mv.classList.add('hotspots-off');
  });
  mv.addEventListener('finished', () => {
    animBtns.forEach(b => b.classList.remove('playing'));
    mv.classList.toggle('hotspots-off', hsBtns[1].classList.contains('on'));
  });

  // ---- Reveal: a slow turn, sound rings on each side, then the collar comes apart and back together
  const section = document.getElementById('reveal');
  const steps = [...document.querySelectorAll('.step')];
  const dots = [...document.querySelectorAll('#dots span')];
  const ringL = document.getElementById('ringL'), ringR = document.getElementById('ringR');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  let ready = false, ticking = false, dur = 5.5;
  rmv.addEventListener('load', () => {
    rmv.animationName = 'updown'; rmv.pause(); dur = rmv.duration || dur; ready = true;
    update(); requestAnimationFrame(() => requestAnimationFrame(update)); setTimeout(update, 300); setTimeout(update, 900);
  });
  function update() {
    ticking = false;
    const r = section.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight));
    steps.forEach(s => { const a = +s.dataset.in, b = +s.dataset.out, f = 0.04; s.style.opacity = Math.min(a === 0 ? 1 : seg(p, a, a + f), 1 - seg(p, b - f, b)); });
    const idx = p < 0.22 ? 0 : p < 0.48 ? 1 : p < 0.74 ? 2 : 3;
    dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    // sound rings: left then right while the "Direction" step shows
    ringL.style.opacity = (p > 0.25 && p < 0.36) ? 1 : 0;
    ringR.style.opacity = (p > 0.35 && p < 0.46) ? 1 : 0;
    if (!ready) return;
    // comes apart during "Inside", back together for "After dark"
    const half = dur / 2;
    const t = p < 0.74 ? ease(seg(p, 0.5, 0.66)) * half : half + ease(seg(p, 0.76, 0.94)) * (half - 0.002);
    rmv.currentTime = t;
    const apart = p < 0.74 ? ease(seg(p, 0.5, 0.66)) : 1 - ease(seg(p, 0.76, 0.94));
    const turn = ease(seg(p, 0, 0.48));
    rmv.cameraTarget = `0m ${lerp(0.068, 0.13, apart).toFixed(4)}m ${lerp(0.008, 0, apart).toFixed(4)}m`;
    rmv.cameraOrbit = `${lerp(0, 360, turn * 0.5 + seg(p, 0.48, 1) * 0.5).toFixed(2)}deg ${lerp(64, 74, apart).toFixed(2)}deg ${lerp(0.5, 0.88, apart).toFixed(3)}m`;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();

  // ---- Prototype-only buttons
  const toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); };
  let count = 0;
  document.getElementById('add').onclick = () => { count++; document.getElementById('count').textContent = count; toast(`${document.getElementById('colorName').textContent} added (prototype, no real purchase)`); };
  document.getElementById('store').onclick = () => toast('Fittings are not part of this prototype');
}
