// Weather over the plate. Drawn at the plate's real pixel size, every frame, so nothing looks upscaled.
const turn = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);

// Where the light sources sit in each painting, as fractions of the image itself.
const lights = {
  forge: {x: .67, y: .6, reach: .36, embers: true, hearth: {x: .67, y: .612, half: .12, rise: .21}},
  scriptorium: {x: .695, y: .497, reach: .3, hearth: {x: .695, y: .517, half: .017, rise: .06, count: 46},
    candles: [[.068, .452], [.047, .21], [.525, .353], [.61, .395], [.508, .491]]},
  'chart-room': {x: .95, y: .634, reach: .16}
};

function softDot(tint = '255,255,255') {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext('2d');
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(' + tint + ',1)');
  glow.addColorStop(.35, 'rgba(' + tint + ',.55)');
  glow.addColorStop(1, 'rgba(' + tint + ',0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return sprite;
}

function fogBank() {
  const sprite = document.createElement('canvas');
  sprite.width = 900;
  sprite.height = 420;
  const ctx = sprite.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const radius = rand(60, 130);
    const x = rand(radius, 900 - radius), y = 210 + rand(-1, 1) * (210 - radius) * .55;
    const puff = ctx.createRadialGradient(x, y, 0, x, y, radius);
    puff.addColorStop(0, 'rgba(226,230,228,.085)');
    puff.addColorStop(.6, 'rgba(226,230,228,.03)');
    puff.addColorStop(1, 'rgba(226,230,228,0)');
    ctx.fillStyle = puff;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return sprite;
}

export async function mountLandscape(signal) {
  const banner = document.querySelector('[data-landscape]');
  if (!banner || !('IntersectionObserver' in window)) return;
  const scene = banner.dataset.landscape;
  const plate = banner.querySelector('.folio-landscape');
  if (!plate) return;
  try { await plate.decode(); } catch { return; }
  if (signal.aborted || !plate.naturalWidth) return;

  const layer = document.createElement('canvas');
  layer.className = 'scene-atmosphere';
  layer.setAttribute('aria-hidden', 'true');
  const ctx = layer.getContext('2d');
  if (!ctx) return;
  banner.append(layer);

  const light = lights[scene];
  const raining = scene === 'roadstead';
  const snowing = !light && !raining;
  const dot = softDot();
  const fire = light?.hearth ? [softDot('255,226,150'), softDot('255,150,48'), softDot('226,70,22')] : null;
  const fog = light ? null : fogBank();
  let w = 0, h = 0, flakes = [], drops = [], banks = [], sparks = [], motes = [], tongues = [], wicks = [], lamp = null, hearth = null;

  // Map a point in the painting to the cropped box (object-fit: cover).
  function place(u, v) {
    const scale = Math.max(w / plate.naturalWidth, h / plate.naturalHeight);
    const [px, py] = getComputedStyle(plate).objectPosition.split(' ').map(part => parseFloat(part) / 100);
    const iw = plate.naturalWidth * scale, ih = plate.naturalHeight * scale;
    return {x: (w - iw) * (Number.isFinite(px) ? px : .5) + u * iw, y: (h - ih) * (Number.isFinite(py) ? py : .5) + v * ih, size: iw};
  }

  function newFlake(anywhere) {
    const roll = Math.random();
    const layer = roll < .55 ? 0 : roll < .9 ? 1 : 2;
    const size = [rand(2.2, 3.4), rand(3.8, 5.6), rand(8, 13)][layer];
    return {x: anywhere ? rand(-20, w + 20) : rand(-60, w), y: anywhere ? rand(0, h) : -14, layer, size,
      fall: [rand(13, 20), rand(24, 34), rand(46, 62)][layer], phase: rand(0, turn), sway: rand(.25, .6),
      alpha: [rand(.3, .45), rand(.5, .7), rand(.16, .26)][layer]};
  }
  function newDrop(anywhere) {
    const depth = Math.random();
    return {x: rand(-40, w + 60), y: anywhere ? rand(0, h) : -30, length: 12 + depth * 20, fall: 620 + depth * 520, alpha: .07 + depth * .17};
  }
  // One lick of flame: born on the coals, taller near the middle of the hearth.
  function newTongue() {
    const off = (Math.random() + Math.random() - 1);
    const reach = 1 - Math.abs(off) * .75;
    return {x: hearth.x + off * hearth.half, y: hearth.y + rand(-.01, .012) * hearth.size, age: 0, life: rand(.7, 1.4) * (.5 + reach * .5),
      climb: hearth.rise * reach * rand(.7, 1), size: hearth.half * rand(.13, .25), phase: rand(0, turn), lean: rand(-.25, .25)};
  }
  function newSpark() {
    return {x: lamp.x + rand(-.08, .08) * lamp.size, y: hearth ? hearth.y - hearth.rise * .4 : lamp.y, vx: rand(-6, 9), vy: -rand(18, 44), age: 0, life: rand(2.4, 4.6), phase: rand(0, turn), size: rand(1.5, 3.4)};
  }

  function resize() {
    const box = banner.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = box.width; h = box.height;
    layer.width = Math.round(w * ratio);
    layer.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const area = w * h;
    if (snowing) flakes = Array.from({length: Math.min(80, Math.round(area / 8500))}, () => newFlake(true));
    if (raining) drops = Array.from({length: Math.min(190, Math.round(area / 3600))}, () => newDrop(true));
    if (fog) banks = Array.from({length: 4}, (_, i) => ({x: rand(-w, w * .5), y: h * (.28 + i * .13), width: w * rand(1.6, 2.2), speed: rand(4, 9), alpha: rand(.55, .9)}));
    if (light) {
      lamp = place(light.x, light.y);
      wicks = (light.candles || []).map(([u, v], i) => Object.assign(place(u, v), {phase: i * 2.4}));
      if (light.hearth) {
        const base = place(light.hearth.x, light.hearth.y);
        hearth = {x: base.x, y: base.y, size: base.size, half: light.hearth.half * base.size, rise: light.hearth.rise * base.size};
        tongues = Array.from({length: light.hearth.count || 170}, () => { const t = newTongue(); t.age = rand(0, t.life); return t; });
      }
      sparks = light.embers ? Array.from({length: 16}, () => Object.assign(newSpark(), {age: rand(0, 3)})) : [];
      motes = Array.from({length: 22}, () => ({x: rand(0, w), y: rand(0, h), vx: rand(-3, 3), vy: rand(-4, -1), phase: rand(0, turn), size: rand(1.2, 2.6)}));
    }
  }

  let clock = 0;
  function paint(dt) {
    clock += dt;
    ctx.clearRect(0, 0, w, h);
    const wind = 9 + 6 * Math.sin(clock * .17) + 3 * Math.sin(clock * .43 + 1.3);

    for (const bank of banks) {
      bank.x += bank.speed * dt;
      if (bank.x > w) bank.x = -bank.width;
      ctx.globalAlpha = bank.alpha * (.8 + .2 * Math.sin(clock * .13 + bank.y));
      ctx.drawImage(fog, bank.x, bank.y - bank.width * .23, bank.width, bank.width * .46);
    }

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const reach = 1 + f.layer * .8;
      f.y += f.fall * dt;
      f.x += (wind * reach + Math.sin(clock * f.sway + f.phase) * 5 * reach) * dt;
      if (f.y > h + 14 || f.x > w + 30) flakes[i] = newFlake(false);
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(dot, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }

    if (drops.length) {
      const slant = -.14;
      ctx.lineCap = 'round';
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.y += d.fall * dt;
        d.x += d.fall * slant * dt;
        if (d.y > h + 30) drops[i] = newDrop(false);
        ctx.globalAlpha = d.alpha;
        ctx.strokeStyle = '#cfd9de';
        ctx.lineWidth = d.length > 22 ? 1.1 : .7;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.length * slant, d.y + d.length);
        ctx.stroke();
      }
    }

    if (lamp) {
      ctx.globalCompositeOperation = 'lighter';
      const flicker = .72 + .13 * Math.sin(clock * 2.1) + .08 * Math.sin(clock * 5.3 + 1) + .05 * Math.sin(clock * 11.7);
      const reach = lamp.size * light.reach * (.94 + .06 * flicker);
      const glow = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, reach);
      glow.addColorStop(0, 'rgba(255,176,84,' + .3 * flicker + ')');
      glow.addColorStop(.4, 'rgba(255,140,52,' + .11 * flicker + ')');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.fillRect(lamp.x - reach, lamp.y - reach, reach * 2, reach * 2);

      // Small shelf candles, each guttering on its own rhythm.
      for (const wick of wicks) {
        const waver = .62 + .2 * Math.sin(clock * 3.1 + wick.phase) + .12 * Math.sin(clock * 7.9 + wick.phase * 2) + .06 * Math.sin(clock * 15 + wick.phase);
        const halo = wick.size * .075 * (.85 + .15 * waver);
        ctx.globalAlpha = .34 * waver;
        ctx.drawImage(fire[1], wick.x - halo, wick.y - halo, halo * 2, halo * 2);
        const core = wick.size * .011;
        ctx.globalAlpha = .85 * waver;
        ctx.drawImage(fire[0], wick.x - core + Math.sin(clock * 9 + wick.phase) * .6, wick.y - core * 2.2, core * 2, core * 3.2);
      }

      for (let i = 0; i < tongues.length; i++) {
        const t = tongues[i];
        t.age += dt;
        if (t.age > t.life) { tongues[i] = newTongue(); continue; }
        const k = t.age / t.life;
        const x = t.x + (Math.sin(clock * 7 + t.phase + k * 5) * .1 + t.lean * k) * hearth.half;
        const y = t.y - t.climb * k * (2 - k) * .9;
        const size = t.size * (1.15 - k * .8);
        ctx.globalAlpha = Math.min(1, k * 8) * (1 - k) * .3;
        ctx.drawImage(fire[k < .3 ? 0 : k < .66 ? 1 : 2], x - size, y - size * 2, size * 2, size * 4);
      }

      for (const m of motes) {
        m.x += (m.vx + Math.sin(clock * .5 + m.phase) * 4) * dt;
        m.y += m.vy * dt;
        if (m.y < -5) { m.y = h + 5; m.x = rand(0, w); }
        if (m.x < -5) m.x = w + 5; else if (m.x > w + 5) m.x = -5;
        const near = Math.max(0, 1 - Math.hypot(m.x - lamp.x, m.y - lamp.y) / (lamp.size * .9));
        ctx.globalAlpha = (.1 + .5 * near) * (.55 + .45 * Math.sin(clock * 1.3 + m.phase));
        ctx.drawImage(dot, m.x - m.size, m.y - m.size, m.size * 2, m.size * 2);
      }

      ctx.fillStyle = '#ffb35c';
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.age += dt;
        if (s.age > s.life) { sparks[i] = newSpark(); continue; }
        s.x += (s.vx + Math.sin(clock * 2.2 + s.phase) * 13) * dt;
        s.y += s.vy * dt;
        const t = s.age / s.life;
        ctx.globalAlpha = Math.sin(Math.PI * t) * .95;
        const size = s.size * (1 - t * .55);
        ctx.drawImage(dot, s.x - size, s.y - size, size * 2, size * 2);
        ctx.fillRect(s.x - .6, s.y - .6, 1.2, 1.2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, frame = 0, last = 0;
  function loop(now) {
    paint(Math.min((now - last) / 1000, .05));
    last = now;
    frame = requestAnimationFrame(loop);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || calm.matches || signal.aborted) { ctx.clearRect(0, 0, w, h); return; }
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(banner);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  observer.observe(banner);
  calm.addEventListener('change', update, {signal});
  document.addEventListener('visibilitychange', update, {signal});
  signal.addEventListener('abort', () => { observer.disconnect(); sizes.disconnect(); cancelAnimationFrame(frame); }, {once: true});
}
