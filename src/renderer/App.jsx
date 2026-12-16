import { useMemo, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DomePreview } from '@/components/DomePreview';
import { OptionSelect } from '@/components/OptionSelect';
import { SummaryTable } from '@/components/SummaryTable';
import { generateDome } from '@/geometry/dome.js';
import { generateZome } from '@/geometry/zome.js';
import { flattenPanels } from '@/flatten/flattenTriangle.js';
import { layoutPages } from '@/layout/pageLayout.js';
import { buildPageSvg } from '@/print/svgPage.js';
import { PAGE_SIZES_CM, toCm } from '@/units.js';
import { useTheme } from '@/useTheme.js';

// Only cuts that leave a level (or nearly level) base. Values are the height
// targets passed to truncateDome, which can differ from the conventional name.
const FRACTIONS = {
  1: [['1', 'Full sphere'], ['0.625', '5/8'], ['0.375', '3/8']],
  2: [['1', 'Full sphere'], ['0.5', '1/2 (hemisphere)']],
  3: [['1', 'Full sphere'], ['0.625', '5/8'], ['0.414', '3/8']],
  4: [['1', 'Full sphere'], ['0.5', '1/2 (hemisphere)'], ['0.375', '3/8']],
};
const FREQUENCIES = Object.keys(FRACTIONS).map((v) => [v, `${v}V`]);
const THEMES = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
const TABS = [['joint', 'One per joint'], ['all', 'Every edge']];
const STRUCTURES = [['dome', 'Geodesic dome'], ['zome', 'Zome']];
const SIDES = [['8', '8'], ['10', '10'], ['12', '12']];
const SLOPES = [['45', 'Steep (45°)'], ['54.7', 'Classic (55°)'], ['63.4', 'Shallow (63°)']];
const defaultLevels = (sides) => String(Number(sides) / 2 + 1);
const levelOptions = (sides) =>
  Array.from({ length: Number(sides) - 1 }, (_, i) => {
    const levels = i + 2;
    return [String(levels), levels === Number(sides) ? 'Closed (full)' : `${levels} levels`];
  });
const UNITS = [['cm', 'cm'], ['in', 'inches']];
const PAGE_SIZES = Object.keys(PAGE_SIZES_CM).map((name) => [name, name]);

export default function App() {
  const [structure, setStructure] = useState('dome');
  const [sides, setSides] = useState('10');
  const [slope, setSlope] = useState('54.7');
  const [levels, setLevels] = useState(defaultLevels('10'));
  const [frequency, setFrequency] = useState('3');
  const [fraction, setFraction] = useState('0.625');
  const [diameter, setDiameter] = useState(30);
  const [diameterText, setDiameterText] = useState('30');
  const [unit, setUnit] = useState('cm');
  const [pageSize, setPageSize] = useState('Letter');
  const [status, setStatus] = useState('');
  const [tabs, setTabs] = useState('joint');
  const [theme, setTheme] = useTheme();

  const radius = toCm(diameter, unit) / 2;

  const data = useMemo(
    () =>
      structure === 'zome'
        ? generateZome({ sides: Number(sides), slope: Number(slope), levels: Number(levels), radius })
        : generateDome({ frequency: Number(frequency), radius, fraction: Number(fraction) }),
    [structure, sides, slope, levels, frequency, radius, fraction]
  );

  const { svgs, skipped } = useMemo(() => {
    const { width, height } = PAGE_SIZES_CM[pageSize];
    const flattened = flattenPanels(data.panelInstances, { onePerJoint: tabs === 'joint' });
    const layout = layoutPages(flattened, { pageWidth: width, pageHeight: height });
    return {
      svgs: layout.pages.map((p) => buildPageSvg(p.items, { pageWidthCm: width, pageHeightCm: height })),
      skipped: layout.skipped,
    };
  }, [data, pageSize, tabs]);

  function changeFrequency(value) {
    setFrequency(value);
    setFraction(FRACTIONS[value][1][0]);
  }

  function changeSides(value) {
    setSides(value);
    setLevels(defaultLevels(value));
  }

  function applyDiameter(event) {
    event?.preventDefault();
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
        {structure === 'dome' ? (
          <>
            <OptionSelect label="Frequency" value={frequency} onChange={changeFrequency} options={FREQUENCIES} />
            <OptionSelect label="Dome fraction" value={fraction} onChange={setFraction} options={FRACTIONS[frequency]} />
          </>
        ) : (
          <>
            <OptionSelect label="Sides" value={sides} onChange={changeSides} options={SIDES} />
            <OptionSelect label="Slope" value={slope} onChange={setSlope} options={SLOPES} />
            <OptionSelect label="Height" value={levels} onChange={setLevels} options={levelOptions(sides)} />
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
        <OptionSelect label="Glue tabs" value={tabs} onChange={setTabs} options={TABS} />
        <OptionSelect label="Appearance" value={theme} onChange={setTheme} options={THEMES} />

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
          columns={['Type', structure === 'zome' ? 'Size' : 'Edges', 'Count']}
          rows={data.panelTypes.map((t) => [t.name, t.size ?? t.edgeClasses.join('-'), t.count])}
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
