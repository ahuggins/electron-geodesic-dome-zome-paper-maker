import { useMemo, useState, type SyntheticEvent } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DomePreview } from '@/components/DomePreview';
import { OptionSelect } from '@/components/OptionSelect';
import { SummaryTable } from '@/components/SummaryTable';
import { generateDome } from '@/geometry/dome.ts';
import { generateZome } from '@/geometry/zome.ts';
import { generateHexDome } from '@/geometry/hexDome.ts';
import { generateYurt } from '@/geometry/yurt.ts';
import { FRACTIONS, HEX_FRACTIONS, type Option } from '@/geometry/presets.ts';
import { flattenPanels } from '@/flatten/flattenTriangle.ts';
import { layoutPages } from '@/layout/pageLayout.ts';
import { buildPageSvg } from '@/print/svgPage.ts';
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
  ['dome', 'Geodesic dome'],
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
  ['20', 'Shallow (20°)'],
  ['30', 'Classic (30°)'],
  ['40', 'Steep (40°)'],
];
const SIDES: Option[] = [
  ['8', '8'],
  ['10', '10'],
  ['12', '12'],
];
const SLOPES: Option[] = [
  ['45', 'Steep (45°)'],
  ['54.7', 'Classic (55°)'],
  ['63.4', 'Shallow (63°)'],
];
const defaultLevels = (sides: string) => String(Number(sides) / 2 + 1);
const levelOptions = (sides: string) =>
  Array.from({ length: Number(sides) - 1 }, (_, i): Option => {
    const levels = i + 2;
    return [String(levels), levels === Number(sides) ? 'Closed (full)' : `${levels} levels`];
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
  const [fraction, setFraction] = useState('0.625');
  const [hexFrequency, setHexFrequency] = useState('3');
  const [hexCut, setHexCut] = useState('-0.25');
  const [yurtSides, setYurtSides] = useState('12');
  const [wall, setWall] = useState('0.25');
  const [pitch, setPitch] = useState('30');
  const [diameter, setDiameter] = useState(30);
  const [diameterText, setDiameterText] = useState('30');
  const [unit, setUnit] = useState<Unit>('cm');
  const [pageSize, setPageSize] = useState<PaperSize>('Letter');
  const [status, setStatus] = useState('');
  const [tabs, setTabs] = useState<Tabs>('all');
  useSystemTheme();

  const radius = toCm(diameter, unit) / 2;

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

  const { svgs, skipped } = useMemo(() => {
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const flattened = flattenPanels(data.panelInstances, { onePerJoint: tabs === 'joint' });
    const layout = layoutPages(flattened, { pageWidth: width, pageHeight: height });
    return {
      svgs: layout.pages.map((p) => buildPageSvg(p.items, { pageWidthCm: width, pageHeightCm: height })),
      skipped: layout.skipped,
    };
  }, [data, pageSize, tabs]);

  function changeFrequency(value: string) {
    setFrequency(value);
    setFraction(FRACTIONS[value][1][0]);
  }

  function changeHexFrequency(value: string) {
    setHexFrequency(value);
    // Cut heights differ between frequencies, so keep the same named fraction.
    const name = HEX_FRACTIONS[hexFrequency].find(([cut]) => cut === hexCut)?.[1];
    const options = HEX_FRACTIONS[value];
    setHexCut((options.find(([, label]) => label === name) ?? options[2])[0]);
  }

  function changeSides(value: string) {
    setSides(value);
    setLevels(defaultLevels(value));
  }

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
        <OptionSelect label="Structure" value={structure} onChange={setStructure} options={STRUCTURES} />
        {structure === 'dome' && (
          <>
            <OptionSelect
              label="Frequency"
              value={frequency}
              onChange={changeFrequency}
              options={FREQUENCIES}
            />
            <OptionSelect
              label="Dome fraction"
              value={fraction}
              onChange={setFraction}
              options={FRACTIONS[frequency]}
            />
          </>
        )}
        {structure === 'hex-dome' && (
          <>
            <OptionSelect
              label="Frequency"
              value={hexFrequency}
              onChange={changeHexFrequency}
              options={HEX_FREQUENCIES}
            />
            <OptionSelect
              label="Dome fraction"
              value={hexCut}
              onChange={setHexCut}
              options={HEX_FRACTIONS[hexFrequency]}
            />
          </>
        )}
        {structure === 'zome' && (
          <>
            <OptionSelect label="Sides" value={sides} onChange={changeSides} options={SIDES} />
            <OptionSelect label="Slope" value={slope} onChange={setSlope} options={SLOPES} />
            <OptionSelect label="Height" value={levels} onChange={setLevels} options={levelOptions(sides)} />
          </>
        )}
        {structure === 'yurt' && (
          <>
            <OptionSelect label="Sides" value={yurtSides} onChange={setYurtSides} options={YURT_SIDES} />
            <OptionSelect label="Wall height" value={wall} onChange={setWall} options={WALLS} />
            <OptionSelect label="Roof slope" value={pitch} onChange={setPitch} options={PITCHES} />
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
        <OptionSelect label="Unit" value={unit} onChange={setUnit} options={UNITS} />
        <OptionSelect label="Paper size" value={pageSize} onChange={setPageSize} options={PAGE_SIZES} />
        <OptionSelect label="Glue tabs" value={tabs} onChange={setTabs} options={GLUE_TABS} />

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
          <TabsTrigger value="3d">3D Preview</TabsTrigger>
          <TabsTrigger value="print">
            Print Layout ({svgs.length} page{svgs.length === 1 ? '' : 's'})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="3d" forceMount className="min-h-0 data-[state=inactive]:hidden print:hidden">
          <DomePreview data={data} radius={radius} />
        </TabsContent>
        {/* Always mounted so printing works from either tab. */}
        <TabsContent
          value="print"
          forceMount
          className="flex min-h-0 flex-col items-center gap-5 overflow-auto bg-neutral-500 p-5 dark:bg-neutral-800 data-[state=inactive]:hidden print:!block print:overflow-visible print:bg-white print:p-0"
        >
          {svgs.map((svg, i) => (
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
