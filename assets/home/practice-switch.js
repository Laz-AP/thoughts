(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let preview;
  let tiles;
  let timer;

  function reset() {
    clearTimeout(timer);
    delete document.documentElement.dataset.sheet;
    preview?.remove();
    tiles?.remove();
    preview = tiles = null;
  }
  window.addEventListener('pagehide', reset);

  function svgElement(name, attributes = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  // Clip the painted, scrolled page itself so the map and embedded media travel with their tiles.
  function cutTiles() {
    const width = innerWidth;
    const height = innerHeight;
    const top = Math.round(-document.body.getBoundingClientRect().top);
    const columns = Math.min(8, Math.max(3, Math.round(width / 165)));
    const rows = Math.min(6, Math.max(3, Math.round(height / 160)));
    const svg = svgElement('svg', {width: 0, height: 0, 'aria-hidden': true});
    svg.style.position = 'fixed';
    const filter = svgElement('filter', {
      id: 'falling-page-tiles', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
      x: 0, y: top, width, height, 'color-interpolation-filters': 'sRGB'
    });
    const merge = svgElement('feMerge');
    const pieces = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const id = row * columns + col;
        const x = Math.round(col * width / columns);
        const y = Math.round(row * height / rows);
        const w = Math.round((col + 1) * width / columns) - x;
        const h = Math.round((row + 1) * height / rows) - y;
        const crop = svgElement('feOffset', {
          in: 'SourceGraphic', x, y: y + top, width: w - 1, height: h - 1, result: 'cut' + id
        });
        const move = svgElement('feOffset', {
          in: 'cut' + id, x: 0, y: top, width, height, result: 'tile' + id
        });
        filter.append(crop, move);
        merge.append(svgElement('feMergeNode', {in: 'tile' + id}));
        pieces.push({move, distance: height - y + 2, order: (rows - 1 - row) * 1.3 + (columns - 1 - col) * .82});
      }
    }
    filter.append(merge);
    svg.append(filter);
    document.documentElement.append(svg);
    pieces.sort((a, b) => a.order - b.order);
    let frame;
    function play(start) {
      function tick(now) {
        const elapsed = now - start;
        pieces.forEach(({move, distance}, rank) => {
          const progress = (elapsed - 80 - 780 * rank / (pieces.length - 1)) / 690;
          if (progress <= 0 || move.getAttribute('dy') === String(distance)) return;
          move.setAttribute('dy', Math.round(distance * Math.min(progress, 1) ** 2));
        });
        if (elapsed < 1580) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    return {play, remove() { cancelAnimationFrame(frame); svg.remove(); }};
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a.practice-switch');
    if (!link || event.defaultPrevented || event.button !== 0 || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey || reducedMotion.matches) return;
    event.preventDefault();
    if (preview) return;
    const returning = document.body.classList.contains('digital');
    const frame = document.createElement('iframe');
    preview = frame;
    frame.className = 'practice-preview';
    frame.title = 'Page transition';
    frame.tabIndex = -1;
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    frame.src = link.href;
    const navigate = () => location.assign(link.href);
    let started = false;
    function begin() {
      if (started || preview !== frame) return;
      started = true;
      clearTimeout(timer);
      if (reducedMotion.matches) { navigate(); return; }
      if (!returning) tiles = cutTiles();
      document.documentElement.dataset.sheet = returning ? 'flip' : 'tiles';
      tiles?.play(performance.now());
      timer = setTimeout(navigate, returning ? 960 : 1600);
    }
    // The destination signals when its layout is ready, without waiting for third-party embeds.
    frame.addEventListener('load', begin, {once: true});
    const onReady = event => {
      if (event.origin === location.origin && event.source === frame.contentWindow &&
          event.data === 'practice-preview-ready') begin();
    };
    const controller = new AbortController();
    window.addEventListener('message', onReady, {signal: controller.signal});
    window.addEventListener('pagehide', () => controller.abort(), {once: true});
    document.documentElement.append(frame);
    timer = setTimeout(navigate, 2600);
  });

  if (window.parent !== window && window.frameElement?.classList.contains('practice-preview')) {
    requestAnimationFrame(() => window.parent.postMessage('practice-preview-ready', location.origin));
  }
})();
