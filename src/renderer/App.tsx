import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { Box, FolderOpen, Printer, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DomePreview } from '@/components/DomePreview';
import { SegmentedControl } from '@/components/SegmentedControl';
import { STRUCTURE_ICONS } from '@/components/StructureIcons';
import { SummaryTable } from '@/components/SummaryTable';
import { generateDome } from '@/geometry/dome.ts';
import { generateZome } from '@/geometry/zome.ts';
import { generateHexDome } from '@/geometry/hexDome.ts';
import { generateYurt } from '@/geometry/yurt.ts';
import { FRACTIONS, HEX_FRACTIONS, pickFraction, type Option } from '@/geometry/presets.ts';
import {
  COVERS,
  DEFAULT_DESIGN,
  FREQUENCIES,
  GLUE_TABS,
  HEX_FREQUENCIES,
  NUMBERS,
  PAGE_SIZES,
  PITCHES,
  SIDES,
  SLOPES,
  STRUCTURES,
  TOP_DOTS,
  UNITS,
  WALLS,
  WINDOW_STYLES,
  YURT_SIDES,
  defaultLevels,
  levelOptions,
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
  const {
    structure,
    frequency,
    fractionName,
    hexFrequency,
    sides,
    slope,
    levels,
    yurtSides,
    wall,
    pitch,
    diameter,
    unit,
    pageSize,
    tabs,
    cover,
    windowStyle,
    numbers,
    topDot,
  } = settings;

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
  const [fraction] = pickFraction(FRACTIONS[frequency], fractionName);
  const [hexCut] = pickFraction(HEX_FRACTIONS[hexFrequency], fractionName);

  function chooseFraction(options: Option[], value: string) {
    change({ fractionName: options.find(([option]) => option === value)![1] });
  }

  const data = useMemo(() => {
    switch (structure) {
      case 'dome':
        return generateDome({ frequency: Number(frequency), radius, fraction: Number(fraction) });
      case 'hex-dome':
        return generateHexDome({ frequency: Number(hexFrequency), radius, cut: Number(hexCut) });
      case 'zome':
        return generateZome({ sides: Number(sides), slope: Number(slope), levels: Number(levels), radius });
      case 'yurt':
        return generateYurt({ sides: Number(yurtSides), wall: Number(wall), pitch: Number(pitch), radius });
    }
  }, [
    structure,
    frequency,
    fraction,
    hexFrequency,
    hexCut,
    sides,
    slope,
    levels,
    yurtSides,
    wall,
    pitch,
    radius,
  ]);

  // Windows are remembered per shape. Size doesn't change which panel is which.
  const shape = JSON.stringify(
    {
      dome: [frequency, fraction],
      'hex-dome': [hexFrequency, hexCut],
      zome: [sides, slope, levels],
      yurt: [yurtSides, wall, pitch],
    }[structure].concat(structure),
  );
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
    () => (numbers === 'yes' ? numberModel(data, { topDown: structure === 'zome' }) : undefined),
    [data, numbers, structure],
  );
  const mapPages = useMemo(() => {
    if (!numbering) return [];
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const model = { vertices: data.vertices, faces: data.faces, windows };
    return buildMapSvgs(model, numbering, { pageWidthCm: width, pageHeightCm: height });
  }, [data, numbering, pageSize, windows]);

  const film = windowStyle === 'film';
  const { plain, glazed, skipped } = useMemo(() => {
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
  }, [data, pageSize, tabs, windows, film, numbering, topDot]);

  function changeSides(value: string) {
    change({ sides: value, levels: defaultLevels(value) });
  }

  const coverPages = cover === 'yes' ? 1 : 0;
  const firstWindowPage = coverPages + mapPages.length + plain.length + 1;
  const windowPages = glazed.length
    ? { film, first: firstWindowPage, last: firstWindowPage + glazed.length - 1 }
    : undefined;

  const pages = (() => {
    const panelPages = [...mapPages, ...plain, ...glazed];
    if (cover === 'no') return panelPages;
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const name =
      structure === 'dome' ? 'Geodesic dome' : STRUCTURES.find(([value]) => value === structure)![1];
    const [, fractionLabel] = pickFraction(
      structure === 'hex-dome' ? HEX_FRACTIONS[hexFrequency] : FRACTIONS[frequency],
      fractionName,
    );
    const version = {
      dome: `${frequency}V ${fractionLabel}`,
      'hex-dome': `${hexFrequency}V ${fractionLabel}`,
      zome: `${sides} sides, ${levels} levels`,
      yurt: `${yurtSides} sides`,
    }[structure];
    const title = `${name} (${version}), ${diameter} ${unit} across, ${data.faces.length} panels`;
    const instructions = buildInstructionsSvg(
      {
        title,
        model: { vertices: data.vertices, faces: data.faces, windows },
        steps: buildSteps({
          structure,
          onePerJoint: tabs === 'joint',
          windows: windowPages,
          mapPage: numbering && coverPages + 1,
          topDot: topDot === 'yes',
        }),
        panels: data.panelTypes.map((t) => ({
          name: t.name,
          detail: t.size ?? `edges ${t.edgeClasses!.join('-')}`,
          count: t.count,
        })),
        check: unit === 'in' ? { cm: toCm(4, 'in'), label: '4 inches' } : { cm: 10, label: '10 cm' },
      },
      { pageWidthCm: width, pageHeightCm: height },
    );
    return [instructions, ...panelPages];
  })();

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
      <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4 print:hidden">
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
        {structure === 'dome' && (
          <>
            <SegmentedControl
              label="Frequency"
              value={frequency}
              onChange={set('frequency')}
              options={FREQUENCIES}
            />
            <SegmentedControl
              label="Dome fraction"
              value={fraction}
              onChange={(value) => chooseFraction(FRACTIONS[frequency], value)}
              options={FRACTIONS[frequency]}
            />
          </>
        )}
        {structure === 'hex-dome' && (
          <>
            <SegmentedControl
              label="Frequency"
              value={hexFrequency}
              onChange={set('hexFrequency')}
              options={HEX_FREQUENCIES}
            />
            <SegmentedControl
              label="Dome fraction"
              value={hexCut}
              onChange={(value) => chooseFraction(HEX_FRACTIONS[hexFrequency], value)}
              options={HEX_FRACTIONS[hexFrequency]}
            />
          </>
        )}
        {structure === 'zome' && (
          <>
            <SegmentedControl label="Sides" value={sides} onChange={changeSides} options={SIDES} />
            <SegmentedControl label="Slope" value={slope} onChange={set('slope')} options={SLOPES} />
            <SegmentedControl
              columns={6}
              label="Height (levels)"
              value={levels}
              onChange={set('levels')}
              options={levelOptions(sides)}
            />
          </>
        )}
        {structure === 'yurt' && (
          <>
            <SegmentedControl
              label="Sides"
              value={yurtSides}
              onChange={set('yurtSides')}
              options={YURT_SIDES}
            />
            <SegmentedControl label="Wall height" value={wall} onChange={set('wall')} options={WALLS} />
            <SegmentedControl label="Roof slope" value={pitch} onChange={set('pitch')} options={PITCHES} />
          </>
        )}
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
        <SegmentedControl label="Glue tabs" value={tabs} onChange={set('tabs')} options={GLUE_TABS} />

        <SegmentedControl label="Instruction page" value={cover} onChange={set('cover')} options={COVERS} />
        <SegmentedControl label="Numbering" value={numbers} onChange={set('numbers')} options={NUMBERS} />
        {structure === 'zome' && (
          <SegmentedControl
            label="Top-corner dot"
            value={topDot}
            onChange={set('topDot')}
            options={TOP_DOTS}
          />
        )}
        {windows.size > 0 && (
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
        {skipped > 0 && (
          <Alert variant="destructive">
            <AlertDescription>
              {skipped} of {data.faces.length} panels are too big for {pageSize} and are not in the print
              layout. Use a smaller diameter.
            </AlertDescription>
          </Alert>
        )}

        <SummaryTable
          title="Struts"
          columns={['Class', 'Length', 'Count']}
          rows={data.strutClasses.map((s) => [s.label, `${s.length.toFixed(2)} cm`, s.count])}
        />
        <SummaryTable
          title="Panels"
          columns={['Type', data.panelTypes[0]?.size ? 'Size' : 'Edges', 'Count']}
          rows={data.panelTypes.map((t) => [t.name, t.size ?? t.edgeClasses!.join('-'), t.count])}
        />
        <p className="text-sm text-muted-foreground">{data.faces.length} panels total</p>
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
