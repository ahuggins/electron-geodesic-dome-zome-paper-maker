import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { Box, FileInput, FolderOpen, Printer, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DomePreview } from '@/components/DomePreview';
import { SegmentedControl } from '@/components/SegmentedControl';
import { STRUCTURE_ICONS } from '@/components/StructureIcons';
import { SummaryTable } from '@/components/SummaryTable';
import { parseObj } from '@/geometry/obj.ts';
import { modelFaceCount } from '@/shapes/model.ts';
import { changeParam, generateShape, getShape, shapeKey } from '@/shapes/index.ts';
import {
  COVERS,
  DEFAULT_DESIGN,
  GLUE_TABS,
  MATERIALS,
  NUMBERS,
  PAGE_SIZES,
  STRUCTURES,
  TOP_DOTS,
  UNITS,
  WINDOW_STYLES,
  parseDesign,
  serializeDesign,
  type Design,
  type Settings,
} from '@/design.ts';
import { flattenPanels } from '@/flatten/flattenTriangle.ts';
import { layoutPages } from '@/layout/pageLayout.ts';
import { buildInstructionsSvg, buildPageSvg } from '@/print/svgPage.ts';
import { buildSteps } from '@/print/instructions.ts';
import { buildMapSvgs } from '@/print/map.ts';
import { buildTemplatePages, describeEdges, makeTemplates, outlineOfType } from '@/print/templates.ts';
import { numberModel } from '@/print/numbering.ts';
import { PAGE_SIZES_CM, toCm } from '@/units.ts';
import { useSystemTheme } from '@/useSystemTheme.ts';

export default function App() {
  const [design, setDesign] = useState(DEFAULT_DESIGN);
  const [saved, setSaved] = useState(() => serializeDesign(DEFAULT_DESIGN));
  const [fileName, setFileName] = useState('');
  const [diameterText, setDiameterText] = useState(String(DEFAULT_DESIGN.settings.diameter));
  const [status, setStatus] = useState('');
  useSystemTheme();

  const { settings } = design;
  const { structure, diameter, unit, pageSize, material, tabs, cover, windowStyle, numbers, topDot } =
    settings;

  const change = (changes: Partial<Settings>) =>
    setDesign((d) => ({ ...d, settings: { ...d.settings, ...changes } }));
  const set =
    <K extends keyof Settings>(key: K) =>
    (value: Settings[K]) =>
      change({ [key]: value });

  const contents = useMemo(() => serializeDesign(design), [design]);
  const dirty = contents !== saved;
  useEffect(() => {
    window.domeApp.setDocument({ contents, dirty });
  }, [contents, dirty]);

  const radius = toCm(diameter, unit) / 2;
  const shapeDef = getShape(structure);
  const params = design.params[structure];
  const { needsModel } = shapeDef;

  const setParam = (key: string, value: string) =>
    setDesign((d) => ({
      ...d,
      params: { ...d.params, [structure]: changeParam(structure, d.params[structure], key, value) },
    }));

  const data = useMemo(
    () => generateShape(structure, params, radius, design.model),
    [structure, params, radius, design.model],
  );

  // Windows are remembered per shape. Size doesn't change which panel is which.
  const shape = shapeKey(structure, params, design.model);
  // Ignore any face a file names that this shape doesn't have.
  const windows = useMemo(
    () => new Set(design.windows[shape]?.filter((face) => face < data.faces.length)),
    [design.windows, shape, data],
  );

  const setWindows = useCallback(
    (update: (current: number[]) => number[]) =>
      setDesign((d) => ({ ...d, windows: { ...d.windows, [shape]: update(d.windows[shape] ?? []) } })),
    [shape],
  );
  const toggleWindow = useCallback(
    (face: number) =>
      setWindows((current) =>
        current.includes(face) ? current.filter((f) => f !== face) : [...current, face],
      ),
    [setWindows],
  );

  const numbering = useMemo(
    () => (numbers === 'yes' ? numberModel(data, { topDown: getShape(structure).topDown }) : undefined),
    [data, numbers, structure],
  );
  const cardboard = material === 'cardboard';
  const cut = useMemo(
    () => (cardboard ? makeTemplates(data.panelInstances, windows) : undefined),
    [cardboard, data, windows],
  );
  const makeMaps = useCallback(
    (steps?: string[]) => {
      if (!numbering || getShape(structure).noMap) return [];
      const { width, height } = PAGE_SIZES_CM[pageSize];
      const model = { vertices: data.vertices, faces: data.faces, windows };
      // On cardboard each place says which template its piece is cut from.
      const labels = cut && data.faces.map((_, i) => `${cut.letterOf[i]}${numbering.panels[i]}`);
      return buildMapSvgs(model, numbering, { pageWidthCm: width, pageHeightCm: height }, labels, steps);
    },
    [data, numbering, structure, pageSize, windows, cut],
  );
  const mapPages = useMemo(() => makeMaps(), [makeMaps]);

  const film = windowStyle === 'film';
  const { plain, glazed, skipped } = useMemo(() => {
    if (cardboard) return { plain: [], glazed: [], skipped: 0 };
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const flattened = flattenPanels(data.panelInstances, {
      onePerJoint: tabs === 'joint',
      windows,
      film,
      numbering,
    });
    if (topDot === 'no') for (const fp of flattened) fp.markTop = false;
    // Same-sized panels then print in number order, which makes them easy to find.
    flattened.sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
    // Window panels get pages of their own, so they can go on different stock.
    const [plain, glazed] = [false, true].map((isWindow) => {
      const panels = flattened.filter((fp) => windows.has(fp.panelId) === isWindow);
      const layout = layoutPages(panels, { pageWidth: width, pageHeight: height });
      return {
        svgs: layout.pages.map((p) => buildPageSvg(p.items, { pageWidthCm: width, pageHeightCm: height })),
        skipped: layout.skipped,
      };
    });
    return { plain: plain.svgs, glazed: glazed.svgs, skipped: plain.skipped + glazed.skipped };
  }, [cardboard, data, pageSize, tabs, windows, film, numbering, topDot]);
  const sheets = useMemo(() => {
    if (!cut) return { pages: [], skipped: 0 };
    const { width, height } = PAGE_SIZES_CM[pageSize];
    return buildTemplatePages(cut.templates, { pageWidthCm: width, pageHeightCm: height }, unit);
  }, [cut, pageSize, unit]);
  const tooBig = cardboard ? sheets.skipped : skipped;

  const coverPages = cover === 'yes' ? 1 : 0;
  const firstWindowPage = coverPages + mapPages.length + plain.length + 1;
  const windowPages = glazed.length
    ? { film, first: firstWindowPage, last: firstWindowPage + glazed.length - 1 }
    : undefined;

  const pages = (() => {
    const printed = cardboard ? sheets.pages : [...plain, ...glazed];
    const panelPages = [...mapPages, ...printed];
    if (cover === 'no') return panelPages;
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const name = shapeDef.coverName ?? shapeDef.label;
    const version = shapeDef.describe(params, design.model);
    const title = `${name} (${version}), ${diameter} ${unit} across, ${data.faces.length} panels`;
    const steps = buildSteps({
      structure,
      onePerJoint: tabs === 'joint',
      windows: windowPages,
      mapPage: numbering && mapPages.length > 0 ? coverPages + 1 : undefined,
      numbered: numbering !== undefined,
      material,
      hasWindows: windows.size > 0,
      topDot: topDot === 'yes',
    });
    // With an assembly map, the steps go on it, above the map.
    const withMap = mapPages.length > 0;
    const instructions = buildInstructionsSvg(
      {
        title,
        model: { vertices: data.vertices, faces: data.faces, windows },
        steps: withMap ? [] : steps,
        panels: cut
          ? cut.templates.map((t) => ({
              name: `template ${t.name}${t.cutout ? ' (window)' : ''}`,
              detail: describeEdges(t.corners, unit),
              count: t.count,
              corners: t.corners,
            }))
          : data.panelTypes.map((t) => ({
              name: t.name,
              detail: t.size ?? `edges ${t.edgeClasses!.join('-')}`,
              count: t.count,
              corners: outlineOfType(data.panelInstances, t.name),
            })),
        check: unit === 'in' ? { cm: toCm(4, 'in'), label: '4 inches' } : { cm: 10, label: '10 cm' },
      },
      { pageWidthCm: width, pageHeightCm: height },
    );
    return [instructions, ...(withMap ? makeMaps(steps) : mapPages), ...printed];
  })();

  async function importModel() {
    const result = await window.domeApp.importModel();
    if (!result.opened) return;
    try {
      parseObj(result.contents);
    } catch (error) {
      setStatus((error as Error).message);
      return;
    }
    setDesign((d) => ({ ...d, model: { name: result.name, obj: result.contents } }));
    setStatus('');
  }

  async function saveDesign(saveAs = false) {
    const written = contents;
    const result = await window.domeApp.saveDesign(saveAs);
    if (!result.saved) return;
    setSaved(written);
    setFileName(result.name);
  }

  async function openDesign() {
    const before = contents;
    const result = await window.domeApp.openDesign();
    if (result.savedName) {
      setSaved(before);
      setFileName(result.savedName);
    }
    if (!result.opened) return;
    let opened: Design;
    try {
      opened = parseDesign(result.contents);
    } catch (error) {
      setStatus((error as Error).message);
      return;
    }
    await window.domeApp.acceptDesign();
    setDesign(opened);
    setSaved(serializeDesign(opened));
    setFileName(result.name);
    setDiameterText(String(opened.settings.diameter));
    setStatus('');
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if (!(event.metaKey || event.ctrlKey) || (key !== 's' && key !== 'o')) return;
      event.preventDefault();
      if (event.repeat) return;
      if (key === 's') saveDesign(event.shiftKey);
      else openDesign();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function applyDiameter(event: SyntheticEvent) {
    event.preventDefault();
    const value = Number(diameterText);
    if (value > 0) change({ diameter: value });
    else setDiameterText(String(diameter));
  }

  async function exportPdf() {
    const result = await window.domeApp.exportPdf({ defaultName: `${structure}-plan.pdf`, pageSize });
    setStatus(result.canceled ? '' : `Saved to ${result.filePath}`);
  }

  return (
    <div className="flex h-screen overflow-hidden print:block print:h-auto print:overflow-visible">
      <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4 print:hidden">
        <h1 className="text-lg font-semibold">Dome Designer</h1>
        <div className="grid gap-1.5">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={openDesign}>
              <FolderOpen aria-hidden="true" />
              Open
            </Button>
            <Button variant="outline" onClick={() => saveDesign()}>
              <Save aria-hidden="true" />
              Save
            </Button>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {fileName || 'Untitled'}
            {dirty && ' · unsaved changes'}
          </p>
        </div>
        <SegmentedControl
          columns={2}
          label="Structure"
          icons={STRUCTURE_ICONS}
          value={structure}
          onChange={set('structure')}
          options={STRUCTURES}
        />
        {needsModel && (
          <div className="grid gap-1.5">
            <Button variant="outline" onClick={importModel}>
              <FileInput aria-hidden="true" />
              Choose OBJ file…
            </Button>
            <p className="text-xs break-all text-muted-foreground">
              {design.model
                ? `${design.model.name}, ${modelFaceCount(design.model)} faces`
                : 'No file chosen yet, so a cube is showing. Diameter sets the longest side of the model.'}
            </p>
          </div>
        )}
        {shapeDef.controls.map((control) => (
          <SegmentedControl
            key={`${structure}-${control.key}`}
            columns={control.columns}
            label={control.label}
            value={params[control.key]}
            onChange={(value) => setParam(control.key, value)}
            options={control.options(params)}
          />
        ))}
        <form className="grid gap-1.5" onSubmit={applyDiameter}>
          <Label htmlFor="diameter">Diameter</Label>
          <Input
            id="diameter"
            type="number"
            min="1"
            step="any"
            value={diameterText}
            onChange={(e) => setDiameterText(e.target.value)}
            onBlur={applyDiameter}
          />
        </form>
        <SegmentedControl label="Unit" value={unit} onChange={set('unit')} options={UNITS} />
        <SegmentedControl
          label="Paper size"
          value={pageSize}
          onChange={set('pageSize')}
          options={PAGE_SIZES}
        />
        <SegmentedControl label="Material" value={material} onChange={set('material')} options={MATERIALS} />
        {!cardboard && (
          <SegmentedControl label="Glue tabs" value={tabs} onChange={set('tabs')} options={GLUE_TABS} />
        )}

        <SegmentedControl label="Instruction page" value={cover} onChange={set('cover')} options={COVERS} />
        <SegmentedControl label="Numbering" value={numbers} onChange={set('numbers')} options={NUMBERS} />
        {shapeDef.topDot && !cardboard && (
          <SegmentedControl
            label="Top-corner dot"
            value={topDot}
            onChange={set('topDot')}
            options={TOP_DOTS}
          />
        )}
        {windows.size > 0 && !cardboard && (
          <div className="grid gap-1.5">
            <SegmentedControl
              label="Windows"
              value={windowStyle}
              onChange={set('windowStyle')}
              options={WINDOW_STYLES}
            />
            {windowPages && (
              <p className="text-xs text-muted-foreground">
                Window panels are on{' '}
                {windowPages.first === windowPages.last
                  ? `page ${windowPages.first}`
                  : `pages ${windowPages.first}–${windowPages.last}`}
                .
              </p>
            )}
          </div>
        )}

        <div className="grid gap-2">
          <Button onClick={exportPdf}>Export PDF</Button>
          <Button variant="outline" onClick={() => window.domeApp.print()}>
            Print
          </Button>
        </div>

        {status && <p className="text-xs break-all text-muted-foreground">{status}</p>}
        {tooBig > 0 && (
          <Alert variant="destructive">
            <AlertDescription>
              {cardboard
                ? `${tooBig} of ${cut?.templates.length} templates are too big for ${pageSize} and are not in the print layout. Use a smaller diameter.`
                : `${tooBig} of ${data.faces.length} panels are too big for ${pageSize} and are not in the print layout. Use a smaller diameter.`}
            </AlertDescription>
          </Alert>
        )}

        {data.strutClasses.length > 0 && (
          <SummaryTable
            title="Struts"
            columns={['Class', 'Length', 'Count']}
            rows={data.strutClasses.map((s) => [s.label, `${s.length.toFixed(2)} cm`, s.count])}
          />
        )}
        {cut ? (
          <SummaryTable
            title="Templates"
            columns={['Template', 'Edges', 'Cut']}
            rows={cut.templates.map((t) => [
              `${t.name}${t.cutout ? ' (window)' : ''}`,
              describeEdges(t.corners, unit),
              t.count,
            ])}
          />
        ) : (
          <SummaryTable
            title="Panels"
            columns={['Type', data.panelTypes[0]?.size ? 'Size' : 'Edges', 'Count']}
            rows={data.panelTypes.map((t) => [t.name, t.size ?? t.edgeClasses!.join('-'), t.count])}
          />
        )}
        <p className="text-sm text-muted-foreground">
          {cut
            ? `${data.faces.length} pieces from ${cut.templates.length} templates`
            : `${data.faces.length} panels total`}
        </p>
      </aside>

      <Tabs defaultValue="3d" className="min-w-0 flex-1 gap-0 print:block">
        <TabsList className="m-2 print:hidden">
          <TabsTrigger value="3d">
            <Box aria-hidden="true" />
            3D Preview
          </TabsTrigger>
          <TabsTrigger value="print">
            <Printer aria-hidden="true" />
            Print Layout ({pages.length} page{pages.length === 1 ? '' : 's'})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="3d" forceMount className="min-h-0 data-[state=inactive]:hidden print:hidden">
          <DomePreview
            data={data}
            radius={radius}
            windows={windows}
            onToggleWindow={toggleWindow}
            onAllWindows={() => setWindows(() => data.faces.map((_, i) => i))}
            onClearWindows={() => setWindows(() => [])}
          />
        </TabsContent>
        {/* Always mounted so printing works from either tab. */}
        <TabsContent
          value="print"
          forceMount
          className="flex min-h-0 flex-col items-center gap-5 overflow-auto bg-neutral-500 p-5 dark:bg-neutral-800 data-[state=inactive]:hidden print:!block print:overflow-visible print:bg-white print:p-0"
        >
          {pages.map((svg, i) => (
            <div
              key={i}
              className="shrink-0 bg-white shadow-lg print:break-after-page print:shadow-none print:last:break-after-auto"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
