export function boundingBox(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/** Deterministic shelf packing of flattened panels onto pages. */
export function layoutPages(flattenedPanels, { pageWidth, pageHeight, margin = 1, gap = 0.3 }) {
  const items = flattenedPanels
    .map((fp) => ({ fp, box: boundingBox(fp.outline) }))
    .sort((a, b) => b.box.height - a.box.height);

  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  const pages = [];
  let page = null;
  let cursorX = margin;
  let cursorY = margin;
  let rowHeight = 0;
  let skipped = 0;

  function newPage() {
    page = { items: [] };
    pages.push(page);
    cursorX = margin;
    cursorY = margin;
    rowHeight = 0;
  }

  newPage();

  for (const { fp, box } of items) {
    if (box.width > usableWidth || box.height > usableHeight) {
      skipped += 1; // panel too large for the page at this scale
      continue;
    }
    if (cursorX + box.width > margin + usableWidth) {
      cursorX = margin;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }
    if (cursorY + box.height > margin + usableHeight) {
      newPage();
    }
    const offsetX = cursorX - box.minX;
    const offsetY = cursorY - box.minY;
    page.items.push({ fp, offsetX, offsetY, box });
    cursorX += box.width + gap;
    rowHeight = Math.max(rowHeight, box.height);
  }

  return { pages: pages.filter((p) => p.items.length), skipped };
}
