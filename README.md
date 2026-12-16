# Domes

A desktop app for designing paper geodesic domes and zomes, and printing the panels to build them.

Pick a shape and size, check it in the 3D preview, then print or export a PDF of flat panels with fold lines, glue tabs and labels.

![3D preview of a 3V 5/8 geodesic dome](img/preview.png)

![Print layout showing triangle panels with fold lines, tabs and edge labels](img/paper.png)

## Download

Get the zip for your computer from the [latest release](https://github.com/ahuggins/electron-geodesic-dome-zome-paper-maker/releases/latest), unzip it and run the app.

| Computer | File |
| --- | --- |
| Mac, Apple silicon | `Paper-Dome-Designer-mac-arm64.zip` |
| Mac, Intel | `Paper-Dome-Designer-mac-x64.zip` |
| Windows | `Paper-Dome-Designer-win-x64.zip` |
| Linux | `Paper-Dome-Designer-linux-x64.zip` |

The builds are not signed by a registered developer, so your system will warn you the first time:

- **Mac:** open the app, dismiss the warning, then go to System Settings > Privacy & Security and choose **Open Anyway**.
- **Windows:** on the SmartScreen prompt, choose **More info**, then **Run anyway**.

## Running from source

Requires Node.js and npm. Developed on macOS.

```sh
npm install
npm start
```

`npm start` builds the interface and opens the app. There is no hot reload, so restart it after changing code.

If npm reports that Electron's install script was not run, approve it:

```sh
npm install-scripts approve electron
```

## Options

| Setting | Choices |
| --- | --- |
| Structure | Geodesic dome or zome |
| Diameter | Widest width of the finished model, in cm or inches |
| Paper size | Letter or A4 |
| Glue tabs | One per joint (saves paper) or every edge |
| Appearance | System, light or dark. Printed pages are always white |

**Geodesic dome** (subdivided icosahedron, triangle panels):

| Frequency | Dome fractions |
| --- | --- |
| 1V | Full sphere, 5/8, 3/8 |
| 2V | Full sphere, 1/2 |
| 3V | Full sphere, 5/8, 3/8 |
| 4V | Full sphere, 1/2, 3/8 |

Only cuts with a level or nearly level base are offered. The fraction names are conventional, not exact heights.

**Zome** (polar zonohedron, diamond panels):

- **Sides:** 8, 10 or 12
- **Slope:** 45°, 55° or 63° from vertical
- **Height:** number of levels from the apex, up to a closed shape. Open zomes end in a row of half-diamonds so they sit level.

## Printing and building

1. Print at **100% / actual size**, not "fit to page".
2. The layout leaves a 0.7 cm margin. Print one page first to check that your printer doesn't clip it.
3. Cut along solid lines and fold along dashed lines.
4. Glue edges with matching letters. With one tab per joint, a plain edge glues onto its neighbour's tab.
5. For zomes, panels are labelled by row, with Row 1 at the apex. Point the corner with the dot upwards.

A warning appears if any panels are too big for the paper. Use a smaller diameter.

## Releases

Every push to `main` builds all platforms with GitHub Actions and publishes a new release. Changes to Markdown files and `img/` are skipped. To build a package for your own computer, run `npm run package`; the zip lands in `release/`.

## Project layout

```
src/
  main.js          Electron main process (window, print, PDF export, theme)
  preload.js       Bridge between the app window and the main process
  renderer/
    App.jsx        Interface
    components/    React components, including shadcn/ui
    geometry/      Dome and zome generators
    flatten/       Turns 3D faces into flat panels with tabs
    layout/        Packs panels onto pages
    print/         Draws each page as SVG
    render3d/      three.js preview
```

Built with Electron, React, Vite, Tailwind CSS, shadcn/ui and three.js.
