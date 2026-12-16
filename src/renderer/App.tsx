import { useCallback, useMemo, useState, type SyntheticEvent } from 'react';
import { Box, Printer } from 'lucide-react';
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
import { flattenPanels } from '@/flatten/flattenTriangle.ts';
import { layoutPages } from '@/layout/pageLayout.ts';
import { buildInstructionsSvg, buildPageSvg } from '@/print/svgPage.ts';
import { buildSteps } from '@/print/instructions.ts';
import { PAGE_SIZES_CM, toCm, type Unit } from '@/units.ts';
import { useSystemTheme } from '@/useSystemTheme.ts';

type Structure = 'dome' | 'hex-dome' | 'zome' | 'yurt';
type Tabs = 'all' | 'joint';

const FREQUENCIES: Option[] = Object.keys(FRACTIONS).map((v) => [v, `${v}V`]);
const GLUE_TABS: Option<Tabs>[] = [
  ['all', 'Every edge'],
  ['joint', 'One per joint'],
];
const STRUCTURES: Option<Structure>[] = [
  ['dome', 'Geodesic'],
  ['hex-dome', 'Hex dome'],
  ['zome', 'Zome'],
  ['yurt', 'Yurt'],
];
const HEX_FREQUENCIES: Option[] = Object.keys(HEX_FRACTIONS).map((v) => [v, `${v}V`]);
const YURT_SIDES: Option[] = [
  ['8', '8'],
  ['12', '12'],
  ['16', '16'],
];
const WALLS: Option[] = [
  ['0.15', 'Low'],
  ['0.25', 'Medium'],
  ['0.35', 'Tall'],
];
const PITCHES: Option[] = [
  ['20', '20°'],
  ['30', '30°'],
  ['40', '40°'],
];
const SIDES: Option[] = [
  ['8', '8'],
  ['10', '10'],
  ['12', '12'],
];
const SLOPES: Option[] = [
  ['45', '45°'],
  ['54.7', '55°'],
  ['63.4', '63°'],
];
const defaultLevels = (sides: string) => String(Number(sides) / 2 + 1);
const levelOptions = (sides: string) =>
  Array.from({ length: Number(sides) - 1 }, (_, i): Option => {
    const levels = i + 2;
    return [String(levels), levels === Number(sides) ? 'Full' : String(levels)];
  });
const UNITS: Option<Unit>[] = [
  ['cm', 'cm'],
  ['in', 'inches'],
];
const PAGE_SIZES = (Object.keys(PAGE_SIZES_CM) as PaperSize[]).map((name): Option<PaperSize> => [name, name]);

export default function App() {
  const [structure, setStructure] = useState<Structure>('dome');
  const [sides, setSides] = useState('10');
  const [slope, setSlope] = useState('54.7');
  const [levels, setLevels] = useState(defaultLevels('10'));
  const [frequency, setFrequency] = useState('3');
  // What was last chosen. A frequency without it shows the closest one instead.
  const [fractionName, setFractionName] = useState('5/8');
  const [hexFrequency, setHexFrequency] = useState('3');
  const [yurtSides, setYurtSides] = useState('12');
  const [wall, setWall] = useState('0.25');
  const [pitch, setPitch] = useState('30');
  const [diameter, setDiameter] = useState(11);
  const [diameterText, setDiameterText] = useState('11');
  const [unit, setUnit] = useState<Unit>('in');
  const [pageSize, setPageSize] = useState<PaperSize>('Letter');
  const [status, setStatus] = useState('');
  const [tabs, setTabs] = useState<Tabs>('all');
  const [cover, setCover] = useState<'yes' | 'no'>('yes');
  useSystemTheme();

  const radius = toCm(diameter, unit) / 2;
  const [fraction] = pickFraction(FRACTIONS[frequency], fractionName);
  const [hexCut] = pickFraction(HEX_FRACTIONS[hexFrequency], fractionName);

  function chooseFraction(options: Option[], value: string) {
    setFractionName(options.find(([option]) => option === value)![1]);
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
  const [windowsByShape, setWindowsByShape] = useState<Record<string, number[]>>({});
  const windows = useMemo(() => new Set(windowsByShape[shape]), [windowsByShape, shape]);

  const toggleWindow = useCallback(
    (face: number) =>
      setWindowsByShape((all) => {
        const current = all[shape] ?? [];
        const next = current.includes(face) ? current.filter((f) => f !== face) : [...current, face];
        return { ...all, [shape]: next };
      }),
    [shape],
  );

  const { svgs, skipped } = useMemo(() => {
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const flattened = flattenPanels(data.panelInstances, { onePerJoint: tabs === 'joint', windows });
    const layout = layoutPages(flattened, { pageWidth: width, pageHeight: height });
    return {
      svgs: layout.pages.map((p) => buildPageSvg(p.items, { pageWidthCm: width, pageHeightCm: height })),
      skipped: layout.skipped,
    };
  }, [data, pageSize, tabs, windows]);

  function changeSides(value: string) {
    setSides(value);
    setLevels(defaultLevels(value));
  }

  const pages = (() => {
    if (cover === 'no') return svgs;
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
        steps: buildSteps({ structure, onePerJoint: tabs === 'joint', windows: windows.size > 0 }),
        panels: data.panelTypes.map((t) => ({
          name: t.name,
          detail: t.size ?? `edges ${t.edgeClasses!.join('-')}`,
          count: t.count,
        })),
        check: unit === 'in' ? { cm: toCm(4, 'in'), label: '4 inches' } : { cm: 10, label: '10 cm' },
      },
      { pageWidthCm: width, pageHeightCm: height },
    );
    return [instructions, ...svgs];
  })();

  function applyDiameter(event: SyntheticEvent) {
    event.preventDefault();
    const value = Number(diameterText);
    if (value > 0) setDiameter(value);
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
        <SegmentedControl
          columns={2}
          label="Structure"
          icons={STRUCTURE_ICONS}
          value={structure}
          onChange={setStructure}
          options={STRUCTURES}
        />
        {structure === 'dome' && (
          <>
            <SegmentedControl
              label="Frequency"
              value={frequency}
              onChange={setFrequency}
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
              onChange={setHexFrequency}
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
            <SegmentedControl label="Slope" value={slope} onChange={setSlope} options={SLOPES} />
            <SegmentedControl
              columns={6}
              label="Height (levels)"
              value={levels}
              onChange={setLevels}
              options={levelOptions(sides)}
            />
          </>
        )}
        {structure === 'yurt' && (
          <>
            <SegmentedControl label="Sides" value={yurtSides} onChange={setYurtSides} options={YURT_SIDES} />
            <SegmentedControl label="Wall height" value={wall} onChange={setWall} options={WALLS} />
            <SegmentedControl label="Roof slope" value={pitch} onChange={setPitch} options={PITCHES} />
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
        <SegmentedControl label="Unit" value={unit} onChange={setUnit} options={UNITS} />
        <SegmentedControl label="Paper size" value={pageSize} onChange={setPageSize} options={PAGE_SIZES} />
        <SegmentedControl label="Glue tabs" value={tabs} onChange={setTabs} options={GLUE_TABS} />

        <SegmentedControl
          label="Instruction page"
          value={cover}
          onChange={setCover}
          options={[
            ['yes', 'Include'],
            ['no', 'Skip'],
          ]}
        />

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
            onAllWindows={() =>
              setWindowsByShape((all) => ({ ...all, [shape]: data.faces.map((_, i) => i) }))
            }
            onClearWindows={() => setWindowsByShape((all) => ({ ...all, [shape]: [] }))}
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
