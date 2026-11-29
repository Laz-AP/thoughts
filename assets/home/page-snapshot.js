import '../vendor/html2canvas-1.4.1/html2canvas.min.js';

export async function captureViewport() {
  const width = innerWidth, height = innerHeight;
  const x = scrollX, y = scrollY;
  const headerTop = document.querySelector('header.site').getBoundingClientRect().top;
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
    ignoreElements: el => el.classList.contains('practice-paper') || el === mapCanvas,
    async onclone(doc) {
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
