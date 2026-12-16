import { generateDome } from './geometry/dome.js';
import { flattenPanel } from './flatten/flattenTriangle.js';
import { layoutPages } from './layout/pageLayout.js';
import { buildPageSvg } from './print/svgPage.js';
import { PAGE_SIZES_CM, toCm } from './units.js';
import { DomeScene } from './render3d/scene.js';

const el = (id) => document.getElementById(id);

const scene = new DomeScene(el('view3d'));

let currentData = null;

function renderSummary(data) {
  const strutRows = data.strutClasses
    .map((s) => `<tr><td>${s.label}</td><td>${s.length.toFixed(2)} cm</td><td>${s.count}</td></tr>`)
    .join('');
  const panelRows = data.panelTypes
    .map((t) => `<tr><td>${t.name}</td><td>${t.edgeClasses.join('-')}</td><td>${t.count}</td></tr>`)
    .join('');

  el('summary').innerHTML = `
    <h3>Struts</h3>
    <table><thead><tr><th>Class</th><th>Length</th><th>Count</th></tr></thead><tbody>${strutRows}</tbody></table>
    <h3>Panels</h3>
    <table><thead><tr><th>Type</th><th>Edges</th><th>Count</th></tr></thead><tbody>${panelRows}</tbody></table>
    <p>${data.faces.length} panels total</p>
  `;
}

function renderPrintLayout(data, pageSize) {
  const page = PAGE_SIZES_CM[pageSize];
  const flattened = data.panelInstances.map((p) => flattenPanel(p));
  const { pages, skipped } = layoutPages(flattened, { pageWidth: page.width, pageHeight: page.height, margin: 1.2 });

  const container = el('printLayout');
  container.innerHTML = '';
  pages.forEach((p) => {
    const pageDiv = document.createElement('div');
    pageDiv.className = 'print-page';
    pageDiv.innerHTML = buildPageSvg(p.items, { pageWidthCm: page.width, pageHeightCm: page.height });
    container.appendChild(pageDiv);
  });

  el('pageCount').textContent = `${pages.length} page${pages.length === 1 ? '' : 's'}`;
  el('warning').textContent = skipped
    ? `${skipped} of ${data.faces.length} panels are too big for ${pageSize} and are not in the print layout. Use a smaller diameter.`
    : '';
}

function generate() {
  const frequency = parseInt(el('frequency').value, 10);
  const fraction = parseFloat(el('fraction').value);
  const diameterValue = parseFloat(el('diameter').value);
  const unit = el('unit').value;
  const diameterCm = toCm(diameterValue, unit);
  const radius = diameterCm / 2;

  currentData = generateDome({ frequency, radius, fraction });
  scene.setDome(currentData, radius);
  renderSummary(currentData);
  renderPrintLayout(currentData, el('pageSize').value);
  el('status').textContent = '';
}

function switchTab(which) {
  el('view3d').classList.toggle('hidden', which !== '3d');
  el('printLayout').classList.toggle('hidden', which !== 'print');
  el('tab3d').classList.toggle('active', which === '3d');
  el('tabPrint').classList.toggle('active', which === 'print');
  if (which === '3d') scene.resize();
}

// Only cuts that leave a level (or nearly level) base. Values are the height
// targets passed to truncateDome, which can differ from the conventional name.
const FRACTIONS = {
  1: [['Full sphere', 1], ['5/8', 0.625], ['3/8', 0.375]],
  2: [['Full sphere', 1], ['1/2 (hemisphere)', 0.5]],
  3: [['Full sphere', 1], ['5/8', 0.625], ['3/8', 0.414]],
  4: [['Full sphere', 1], ['1/2 (hemisphere)', 0.5], ['3/8', 0.375]],
};

function updateFractions() {
  const options = FRACTIONS[el('frequency').value];
  el('fraction').replaceChildren(...options.map(([name, value]) => new Option(name, value)));
  el('fraction').selectedIndex = 1;
}

el('frequency').addEventListener('change', updateFractions);
el('generate').addEventListener('click', generate);
for (const id of ['frequency', 'fraction', 'diameter', 'unit']) {
  el(id).addEventListener('change', generate);
}
el('pageSize').addEventListener('change', () => {
  if (currentData) renderPrintLayout(currentData, el('pageSize').value);
});

el('tab3d').addEventListener('click', () => switchTab('3d'));
el('tabPrint').addEventListener('click', () => switchTab('print'));

el('printBtn').addEventListener('click', async () => {
  await window.domeApp.print();
});

el('exportPdfBtn').addEventListener('click', async () => {
  const pageSize = el('pageSize').value;
  const result = await window.domeApp.exportPdf({ defaultName: 'dome-plan.pdf', pageSize });
  el('status').textContent = result.canceled ? '' : `Saved to ${result.filePath}`;
});

updateFractions();
switchTab('3d');
generate();
