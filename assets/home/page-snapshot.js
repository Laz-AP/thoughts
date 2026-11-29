import '../vendor/html2canvas-1.4.1/html2canvas.min.js';

export async function captureViewport() {
  const width = innerWidth, height = innerHeight;
  const x = scrollX, y = scrollY;
  const headerTop = document.querySelector('header.site').getBoundingClientRect().top;
  // Keep offscreen homepage sections in the layout without fetching their images and embeds.
  const ignored = new WeakSet();
  const blockSelector = 'section.wrap, article > figure';
  const sectionHeights = [...document.querySelectorAll(blockSelector)].map(section => {
    const rect = section.getBoundingClientRect();
    if (rect.top < height && rect.bottom > 0) return null;
    for (const child of section.children) ignored.add(child);
    return rect.height;
  });
  const mapCanvas = document.querySelector('#map canvas.maplibregl-canvas');
  let mapImage;
  if (mapCanvas && window.AP_captureMapFrame) {
    const rect = mapCanvas.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < height) {
      mapImage = await Promise.race([
        window.AP_captureMapFrame(), new Promise(resolve => setTimeout(resolve, 180, null))
      ]);
    }
  }
  const canvas = await window.html2canvas(document.documentElement, {
    width, height, x, y, scrollX: x, scrollY: y, windowWidth: width, windowHeight: height,
    scale: Math.min(devicePixelRatio || 1, 1.5, 1600 / width, 1600 / height),
    imageTimeout: 900, logging: false, useCORS: true, backgroundColor: '#f5f4f0',
    ignoreElements: el => el.tagName === 'IFRAME' || ignored.has(el) ||
      el.classList.contains('practice-paper') || el === mapCanvas,
    async onclone(doc) {
      doc.querySelectorAll(blockSelector).forEach((section, i) => {
        if (sectionHeights[i] !== null) section.style.height = sectionHeights[i] + 'px';
      });
      const feed = document.querySelector('.sketch-feed');
      const clonedFeed = doc.querySelector('.sketch-feed');
      if (feed && clonedFeed) clonedFeed.style.minHeight = feed.getBoundingClientRect().height + 'px';
      const header = doc.querySelector('header.site');
      header.style.position = 'relative';
      header.style.top = (headerTop + y) + 'px';
      if (mapImage) {
        const image = doc.createElement('img');
        image.className = mapCanvas.className;
        image.style.cssText = mapCanvas.style.cssText;
        image.src = mapImage;
        doc.querySelector('.maplibregl-canvas-container')?.prepend(image);
        await image.decode();
      }
    }
  });
  return canvas.toDataURL('image/jpeg', .84);
}
