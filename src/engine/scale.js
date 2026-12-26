// Integer-zoom pixel-crisp viewport calculation (ported & adapted from Morgenrot's start.js).
// Picks a whole-number device-pixel zoom factor k so visible height stays ~360-390 px
// with variable width and zero fractional pixel shimmer on phone (844x390) and PC (1280x720 / 1920x1080).

export function computeViewport(innerWidth = window.innerWidth, innerHeight = window.innerHeight, dpr = window.devicePixelRatio || 1) {
  const physW = Math.max(320, Math.round(innerWidth * dpr));
  const physH = Math.max(240, Math.round(innerHeight * dpr));

  // Target ~360-390 logical pixels vertically; pick exact integer zoom k
  // Use the full map width before zooming in on wide landscape phones.
  const mapWidth = 1024;
  const k = Math.max(1, Math.round(physH / 360), Math.ceil(physW / mapWidth), Math.ceil(physH / 440));
  const width = Math.max(320, Math.min(mapWidth, Math.ceil(physW / k)));
  const height = Math.max(240, Math.min(440, Math.ceil(physH / k)));

  const cssWidth = (width * k) / dpr;
  const cssHeight = (height * k) / dpr;

  return { width, height, k, dpr, cssWidth, cssHeight, portrait: innerHeight > innerWidth };
}
