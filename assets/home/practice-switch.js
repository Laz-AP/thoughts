(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const grainURL = new URL('paper-grain.svg', document.currentScript.src);
  const key = 'architects-palette.paper-turn';
  const root = document.documentElement;
  let layer, timer, frame;

  function reset() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    layer?.remove();
    layer = null;
    delete root.dataset.paperCover;
  }
  window.addEventListener('pagehide', reset);

  function overlay(effect) {
    layer = document.createElement('div');
    layer.className = 'practice-paper ' + effect;
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    return layer;
  }

  function tiles() {
    const paper = overlay('falling');
    const columns = Math.min(8, Math.max(3, Math.round(innerWidth / 165)));
    const rows = Math.min(6, Math.max(3, Math.round(innerHeight / 160)));
    const count = Math.round(columns * rows / 2);
    const bands = Math.max(2, Math.min(Math.floor(count / 2), Math.round(Math.sqrt(count * innerHeight / innerWidth))));
    const pieces = [];
    for (let r = 0; r < bands; r++) {
      const row = document.createElement('div');
      row.className = 'paper-row';
      row.style.flex = .9 + Math.random() * .2;
      const length = Math.floor(count / bands) + (r < count % bands ? 1 : 0);
      for (let c = 0; c < length; c++) {
        const piece = document.createElement('div');
        piece.className = 'paper-tile';
        piece.style.flex = .86 + Math.random() * .28;
        piece.style.setProperty('--drift', (Math.random() * 20 - 10) + 'px');
        piece.style.setProperty('--angle', (Math.random() * 7 - 3.5) + 'deg');
        row.append(piece);
        pieces.push({piece, order: (bands - r - 1) * .85 + (length - c - 1) * .55 + Math.random() * .35});
      }
      paper.append(row);
    }
    pieces.sort((a, b) => a.order - b.order);
    pieces.forEach(({piece}, i) => piece.style.setProperty('--delay', (100 + 860 * i / (count - 1)) + 'ms'));
    timer = setTimeout(reset, 1820);
  }

  // Sweep a single curved sheet from the right. Integrating the bend angle
  // along its width keeps the paper's length constant while its edge curls.
  function turnSheet(done) {
    const paper = overlay('turning');
    const canvas = document.createElement('canvas');
    paper.append(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { done(); return; }
    let grain;
    const texture = new Image();
    texture.onload = () => { grain = ctx.createPattern(texture, 'repeat'); };
    texture.src = grainURL;
    const {width, height} = paper.getBoundingClientRect();
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    ctx.scale(scale, scale);
    const segments = 60;
    const step = (width + 4) / segments;
    const camera = 2.8 * width;
    function edge(t, side) {
      let x = width + 2, z = 0;
      const points = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const bend = Math.sin(Math.PI * t);
        const angle = (1 - t) * 1.74 + bend * (-.77 + 1.76 * u * u + side * .43 * u);
        const depth = camera / (camera - z);
        const y = side * (height / 2 + 2) - bend * u * u * height * .16;
        points.push({x: width + (x - width) * depth, y: height / 2 + y * depth, angle});
        x -= step * Math.cos(angle);
        z += step * Math.sin(angle);
      }
      return points;
    }
    function draw(now) {
      const t = Math.min(1, (now - start) / 930);
      const eased = t * t * (3 - 2 * t);
      const upper = edge(eased, -1), lower = edge(eased, 1);
      ctx.clearRect(0, 0, width, height);
      const outline = new Path2D();
      outline.moveTo(upper[0].x, upper[0].y);
      for (const p of upper) outline.lineTo(p.x, p.y);
      for (let i = segments; i >= 0; i--) outline.lineTo(lower[i].x, lower[i].y);
      outline.closePath();
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.48)';
      ctx.shadowBlur = 22 * Math.sin(Math.PI * t);
      ctx.shadowOffsetX = -12 * Math.sin(Math.PI * t);
      ctx.fillStyle = '#faf9f5';
      ctx.fill(outline);
      ctx.restore();
      for (let i = 0; i < segments; i++) {
        const a = upper[i], b = upper[i+1], c = lower[i+1], d = lower[i];
        const angle = (a.angle + d.angle) / 2;
        const shade = Math.round(53 * Math.sin(angle) ** 2 - 8 * Math.max(0, -Math.cos(angle)));
        ctx.fillStyle = 'rgb(' + [250 - shade, 249 - shade, 245 - shade].join(',') + ')';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .8; ctx.stroke();
      }
      if (grain) { ctx.fillStyle = grain; ctx.fill(outline); }
      if (t < 1) frame = requestAnimationFrame(draw);
      else { paper.className = 'practice-paper'; canvas.remove(); done(); }
    }
    const start = performance.now();
    frame = requestAnimationFrame(draw);
  }

  // Read the one-shot handoff in the head so the real destination opens under paper.
  let arrival;
  try {
    arrival = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
  } catch { /* Ordinary navigation also works with storage disabled. */ }
  if (!motion.matches && arrival?.path === location.pathname &&
      Date.now() - arrival.time < 30000 && ['falling','fading'].includes(arrival.effect)) {
    root.dataset.paperCover = '';
    function reveal() {
      if (document.readyState === 'loading') return;
      document.removeEventListener('readystatechange', reveal);
      frame = requestAnimationFrame(() => {
        if (motion.matches) { reset(); return; }
        if (arrival.effect === 'falling') tiles();
        else { overlay('fading'); timer = setTimeout(reset, 790); }
        delete root.dataset.paperCover;
      });
    }
    document.addEventListener('readystatechange', reveal);
    reveal();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a.practice-switch');
    if (!link || motion.matches || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (layer) return;
    const returning = document.body.classList.contains('digital');
    function navigate() {
      try {
        sessionStorage.setItem(key, JSON.stringify({
          path: link.pathname, time: Date.now(), effect: returning ? 'fading' : 'falling'
        }));
      } catch { /* Continue to the destination. */ }
      location.assign(link.href);
    }
    if (returning) turnSheet(navigate);
    else { overlay('cover-in'); timer = setTimeout(navigate, 230); }
  });
})();
