# Domes

A desktop app for designing paper geodesic domes, hex domes, zomes and yurts, and printing the panels to build them.

Pick a shape and size, check it in the 3D preview, then print or export a PDF of flat panels with fold lines, glue tabs and labels.

![3D preview of a 3V 5/8 geodesic dome](img/preview.png)

![Print layout showing triangle panels with fold lines, tabs and edge labels](img/paper.png)

## Download

Get the zip for your computer from the [latest release](https://github.com/ahuggins/electron-geodesic-dome-zome-paper-maker/releases/latest), then follow the steps for your system below.

| Computer | File |
| --- | --- |
| Mac, Apple silicon (M1 or newer) | `Paper-Dome-Designer-mac-arm64.zip` |
| Mac, Intel | `Paper-Dome-Designer-mac-x64.zip` |
| Windows | `Paper-Dome-Designer-win-x64.zip` |
| Linux | `Paper-Dome-Designer-linux-x64.zip` |

The builds are not signed by a registered developer, so Mac and Windows warn you the first time you open the app.

### Mac

Needs macOS 13 (Ventura) or newer. Not sure which Mac you have? Open the Apple menu > About This Mac. "Chip: Apple" means Apple silicon; "Processor: Intel" means Intel.

1. Double-click the zip to unzip it, then drag **Paper Dome Designer** into your Applications folder.
2. Open the app. When macOS blocks it, click **Done** (not **Move to Trash**).
3. Go to **System Settings > Privacy & Security**, scroll down and click **Open Anyway** next to the message about Paper Dome Designer.
4. Confirm. You only need to do this once for each version you download.

If **Open Anyway** doesn't appear, or macOS says the app is damaged, run this in Terminal and open the app again:

```sh
xattr -dr com.apple.quarantine "/Applications/Paper Dome Designer.app"
```

### Windows

1. Right-click the zip, choose **Extract All**, and pick where to keep the app.
2. Open the extracted folder and run **Paper Dome Designer.exe**.
3. If **Windows protected your PC** appears, click **More info**, then **Run anyway**.

Keep the whole folder together; the `.exe` needs the files next to it.

### Linux

```sh
unzip Paper-Dome-Designer-linux-x64.zip -d paper-dome-designer
cd paper-dome-designer
./domes
```

If it stops with an error about the SUID sandbox (common on Ubuntu 23.10 and newer), run this once inside the folder, then start the app again:

```sh
sudo chown root:root chrome-sandbox
sudo chmod 4755 chrome-sandbox
```

## Running from source

Requires Node.js 22.18 or newer and npm. Developed on macOS.

```sh
npm install
npm start
```

`npm start` builds everything and opens the app, much as a release would run.

While working on the code, use this instead:

```sh
npm run dev
```

Changes to the interface (`src/renderer/`) appear in the open window as you save. Changes to `src/main.ts` or `src/preload.ts` need a restart.

## Options

| Setting | Choices |
| --- | --- |
| Structure | Geodesic dome, hex dome, zome or yurt |
| Diameter | Widest width of the finished model, in cm or inches |
| Paper size | Letter or A4 |
| Glue tabs | Every edge (default) or one per joint (saves paper) |

In the 3D preview, click a panel to show it as a window, and again to undo, or use **All windows** and **Clear windows**. On the printed pages, a window has a second outline marked **Window**: cut that middle out to leave a quarter-inch frame (narrower on very small panels). Leave it open, or glue tracing paper or clear plastic behind it. Window panels print on their own pages at the end. Set **Windows** to **Clear film** to print them whole, without the cut-out, on film made for your type of printer. "Window" is printed small in a glue tab, so the sheets are easy to tell apart without marking the glass.

**Save** (Cmd+S, or Ctrl+S) keeps your settings and windows in a `.dome` file, and **Open** (Cmd+O) brings them back. Add Shift to save a copy under another name. The app asks before discarding unsaved changes.

The app follows your system's light or dark mode. Printed pages are always white.

**Geodesic dome** (subdivided icosahedron, triangle panels):

| Frequency | Dome fractions |
| --- | --- |
| 1V | Full sphere, 5/8, 3/8 |
| 2V | Full sphere, 1/2 |
| 3V | Full sphere, 5/8, 3/8 |
| 4V | Full sphere, 1/2, 3/8 |

Only cuts with a level or nearly level base are offered. The fraction names are conventional, not exact heights.

**Hex dome** (the dual of a geodesic dome: 12 pentagons on a full ball, the rest hexagons):

- **Frequency:** 2V, 3V or 4V
- **Dome fraction:** approximately 3/8 (not 3V), 1/2, 5/8, 3/4, or a full sphere. The bottom panels are trimmed so the base is level.

**Yurt** (rectangular wall panels under a pointed roof, open underneath):

- **Sides:** 8, 12 or 16
- **Wall height:** low, medium or tall
- **Roof slope:** 20°, 30° or 40°

**Zome** (polar zonohedron, diamond panels):

- **Sides:** 8, 10 or 12
- **Slope:** 45° (steep), 55° (classic) or 63° (shallow) from vertical
- **Height:** number of levels from the apex, up to a closed shape. Open zomes end in a row of half-diamonds so they sit level.

## Printing and building

With **Numbering** on (the default), both edges of a glued joint carry the same number, such as C12, and each panel has a number like #7, printed small in a glue tab. Zome panels also have a dot marking the top corner; set **Top-corner dot** to **Hide** to leave it off. An **assembly map** shows where each panel goes: add them in number order.

The first page holds drawings of the finished model from the front and from above, building instructions and a line to measure, to check the printed size. Set **Instruction page** to **Skip** to leave it out.

1. Print at **100% / actual size**, not "fit to page".
2. The layout leaves a 0.7 cm margin. Print one page first to check that your printer doesn't clip it.
3. Cut along solid lines and fold along dashed lines.
4. Glue edges with matching letters. With one tab per joint, a plain edge glues onto its neighbour's tab.
5. For zomes, panels are labelled by row, with Row 1 at the apex. Point the corner with the dot upwards.

A warning appears if any panels are too big for the paper. Use a smaller diameter.

## Tests and code style

```sh
npm test          # run the tests
npm run lint      # check for mistakes (ESLint)
npm run typecheck # check types (TypeScript)
npm run format    # reformat the code (Prettier)
```

A git hook runs `npm test` before every push, and `npm install` turns it on. It takes a few seconds. To skip it once, use `git push --no-verify`.

The tests cover the shape geometry, flattening and page layout. GitHub Actions runs the tests, lint, type and format checks before publishing a release.

## Releases

Pushing to `main` doesn't build anything. GitHub Actions publishes a release when you push a version tag. Pull requests run lint, the format and type checks and the tests. To build all platforms without releasing, run the Build workflow by hand from the Actions tab.

To release, tag a commit on `main` and push the tag:

```sh
git push
git tag v0.1.0
git push origin v0.1.0
```

The app takes its version from the tag, so use the form `v1.2.3`. There is no version number to update in `package.json`.

To build a package for your own computer, run `npm run package`; the zip lands in `release/`.

## Project layout

```
src/
  main.ts          Electron main process (window, print, PDF export, theme)
  preload.ts       Bridge between the app window and the main process
  renderer/
    App.tsx        Interface
    components/    React components, including shadcn/ui
    geometry/      Dome, zome and yurt generators
    flatten/       Turns 3D faces into flat panels with tabs
    layout/        Packs panels onto pages
    print/         Draws each page as SVG
    render3d/      three.js preview
```

Built with Electron, React, Vite, Tailwind CSS, shadcn/ui and three.js.

## License

[MIT](LICENSE) © 2026 Andy Huggins
