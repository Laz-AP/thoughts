(() => {
  const link = document.querySelector('.practice-switch');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sheet;
  let timer;

  function clearSheet() {
    clearTimeout(timer);
    sheet?.remove();
    sheet = null;
  }

  window.addEventListener('pagehide', clearSheet);
  window.addEventListener('pageshow', event => { if (event.persisted) clearSheet(); });
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reducedMotion.matches) return;
    event.preventDefault();
    if (sheet) return;

    const returning = document.body.classList.contains('digital');
    const columns = Math.min(12, Math.ceil(innerWidth / 104));
    const rows = Math.min(10, Math.ceil(innerHeight / 108));
    sheet = document.createElement('div');
    sheet.className = 'turning-sheet' + (returning ? ' paper-side' : '');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.style.setProperty('--columns', columns);
    sheet.style.setProperty('--rows', rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const tile = document.createElement('i');
        const across = (returning ? col : columns - 1 - col) / Math.max(1, columns - 1);
        const down = row / Math.max(1, rows - 1);
        tile.style.animationDelay = Math.round(across * 175 + down * 120) + 'ms';
        sheet.append(tile);
      }
    }
    document.body.append(sheet);
    timer = setTimeout(() => location.assign(link.href), 640);
  });
})();
