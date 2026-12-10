# Planner: working notes for Claude

Planner builds **Gantt charts**, **risk registers/matrices** and the **deliverables,
milestones and person-months tables** for academic project proposals, previews them
live, and exports to LaTeX, Word, PowerPoint, ODT, ODP, SVG and PNG. It is used by
academics, PhD students and final-year students who are **not IT experts**.

> Keep this file current. Whenever you change behaviour, architecture, commands,
> the data model or the roadmap, update the relevant section **in the same change**.
> The user makes all git commits and pushes; never commit or push.

Product context: `PRODUCT.md`. Visual design system: `DESIGN.md` (and the
`.impeccable/` folder for the design workflow: surface brief, sidecar, review shots).

## Hard constraints (do not break)

1. **One offline file.** `npm run build` produces `dist/Planner.html`: all JS/CSS,
   the UI font and icons inlined (vite-plugin-singlefile). It must work by
   double-clicking (file://), with **no network access at runtime**: no CDNs, web
   fonts, fetch() or workers loaded from URLs. Libraries must be bundled from npm.
   The same build also writes `dist/web/` (the installable PWA, see below); the
   service worker only registers there (http(s) + manifest link), never from file://.
2. **Non-technical users.** No install steps, no terminals. Plain language in the
   UI (British English, sentence case), help tooltips (`ui/controls/Help.svelte`)
   on anything non-obvious, safe defaults, Undo instead of "Are you sure?".
3. **LaTeX output is included, never pasted.** The user adds exactly one preamble
   line (`\usepackage{<folder>/planner}`) and `\input{<folder>/gantt}` (and
   `risks`, `risk-matrix`, `deliverables`, `milestones`, `effort`, `gantt-legend`
   if used). The chart width follows `\linewidth` and the text uses the document
   font/size, so the funder's font rules hold. Landscape = `pdflscape` `landscape`
   env inside the chart file.
4. **One page is the norm.** A4 by default; A3, A5, B5, US Letter, US Legal, Tabloid
   and custom sizes (50–1200 mm) via `layout/paper.ts`. The fit logic never goes
   below `page.minFontSizePt` when compressing or merging; scaling or splitting is
   explicit.
5. **What you see is what you export.** All outputs derive from the same model →
   layout → geometry pipeline (below), entered through `planChart()`. Exporters
   must not invent their own geometry.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node 20+; developed on Node 26). |
| `npm run dev` | Vite dev server with hot reload. |
| `npm run build` | `dist/Planner.html` (single file, ~1 MB) and `dist/web/` (same page + `manifest.webmanifest`, `sw.js`, icons) via `scripts/build-web.mjs`. |
| `npm test` | Vitest: model, layout, features (paper, tables, merge, hatch, drag), LaTeX/Office export, jsdom UI test. |
| `npm run check` | `svelte-check` (types + a11y). Must report 0 errors and 0 warnings. |
| `npm run latex:check` | Compiles every template × theme × orientation with pdflatex (`-- --lua` adds LuaLaTeX). Checks page count and overfull boxes. Set `PLANNER_TMP` to choose the temp dir. |
| `npm run screenshots [-- outDir]` | After a build: screenshots of `dist/Planner.html` with headless Firefox over WebDriver BiDi (default `docs/screenshots/`, used by the README). |
| `npm run icons` | Re-renders the PWA PNG icons from `pwa/icon.svg` and `pwa/icon-maskable.svg` (`rsvg-convert`). |
| `npx tsx scripts/render-svg.ts [--themes]` | Writes SVGs of every template to `scripts/out/` for visual checks (`rsvg-convert` → PNG). |
| `npx tsx scripts/export-office.ts [template] [theme]` | Writes DOCX/PPTX/ODT/ODP (chart + all tables) to `scripts/out/office/`. |
| `scripts/office-to-pdf.sh files…` | Renders Office/ODF files to PDF with OnlyOffice's `x2t` (installed on the dev machine), for visual checks. LibreOffice is not installed. x2t flattens DOCX cell *pattern* shading (the monochrome hatching) to grey; Word draws it. |

`scripts/out/` is git-ignored scratch output. Chrome is not installed on the dev
machine (so `impeccable shot` does not work); use `npm run screenshots` instead.

## Architecture

```
model/   types.ts      Project and everything in it (schemaVersion!)
         defaults.ts   emptyProject(), new* factories, uid()
         codes.ts      automatic codes WP1, T1.2, D2.1, MS3, R4 (custom codes override)
         spans.ts      task / WP spans
         validate.ts   issues (timing, cycles, out of range) + wouldCycle()
         ops.ts        editor mutations (add/delete/move/duplicate, unit conversion, mode)
         crypto.ts     password-protected files (Web Crypto, offline)
         drag.ts       beginDrag()/applyDrag(): move or resize from the preview,
                       always applied from the original dates (no drift), clamped
         doc-table.ts  DocTable: format-neutral table (columns with width fractions,
                       cells with fill/strength/bold, totals row) + sizeColumns()
         tables.ts     deliverableTable, milestoneTable, effortTable, wpEffort,
                       hasTable, docTable(p, id): the TABLES list
         risk.ts       scoring, bands, riskTable() (a DocTable), riskMatrix()
         templates.ts  dummy starter projects (EPSRC-style grant, PhD, FYP), also test fixtures
         migrate.ts    JSON → current Project; fills missing settings
layout/  paper.ts      PAPERS, paperSize/pageSize (custom too), portraitTextWidth, pageLabel
         plan.ts       planChart(p) → {L, G}: THE entry point; applies 'merge'
         time.ts       header rows (years/quarters/months/weeks), captions
         gantt-layout.ts  rows, bars (with owners), markers, arrows in COLUMN units;
                       mergeCandidates()/buildLayout(p, {merge: k}) for shared rows
         geometry.ts   mm placement on the page, label widths, legend wrapping,
                       fit strategies (compress / scale / split / none)
         hit.ts        pageTargets(): bars/markers/rows in page mm for the preview overlay
         legend.ts     legend content (paragraphs of items)
         arrows.ts     dependency elbow routes (column + mm offset points)
         measure.ts    Helvetica AFM text widths (deterministic; no DOM)
render/  scene.ts      geometry → primitives (rect/poly/ellipse/line/text in mm), hatching
         svg.ts        scene → SVG (preview, SVG/PNG export, DOCX/ODT pictures)
         table-scene.ts  any DocTable as primitives (ODP slides)
export/  latex/        bundle.ts (zip contents), gantt-tex.ts (TikZ), table-tex.ts
                       (DocTable → longtable + colortbl; TikZ risk matrix), escape.ts
         table-model.ts  "Gantt as table" grid shared by DOCX and ODT (with patterns)
         docx.ts       `docx` library; table or SVG+PNG picture; DocTables in a portrait section
         pptx.ts       `pptxgenjs`; native shapes from the scene; DocTables as tables
         odf.ts        hand-written ODF XML (ODT tables/pictures, ODP shapes)
         download.ts   browser download helpers, SVG→PNG via canvas
themes/  themes.ts     Gantt themes = design tokens only; hatch tokens + hatchSegments()
         palettes.ts   colour palettes (incl. Okabe–Ito colour-blind safe)
         risk-styles.ts table styles (all DocTables) + cellColours()
         colour.ts     hex helpers; tint(c,a) == xcolor c!a, shade(c,a) == c!a!black
store/   project.svelte.ts  the single reactive Project, undo/redo (+ gestures),
                       autosave, UI state (tab, preview view, zoom, appearance,
                       folded WPs), selection + reveal, notices, removed() (Undo notice)
         files.ts      open/save: File System Access (save in place) with download
                       fallback; PWA launchQueue (files opened from the OS)
ui/      App.svelte (cloth header, tabs, shortcuts, install prompt, appearance),
         Preview.svelte (desk: view switcher, fit status, budget rule, checks list,
         drag/keyboard overlay, selection band, floating zoom), TablePreview.svelte,
         TemplateDialog.svelte, SaveDialog.svelte, PasswordDialog.svelte, UnsavedDialog.svelte, Toast.svelte (persistent live region),
         tabs/ (Project [partners], Plan [WpCard, TaskRow, MilestoneRow], Risks,
         Tables [person-months grid, captions], Style [paper sizes, fit], Export),
         controls/ (Help, PeriodSelect, ColourInput, DepsEditor, RowMenu), app.css
pwa/     icon.svg, icon-maskable.svg (+ PNGs from `npm run icons`),
         manifest.webmanifest, sw.js (template; build stamps the cache version)
scripts/ build-web.mjs (post-build), screenshots.mjs, check-latex.ts, render-svg.ts,
         export-office.ts, office-to-pdf.sh
```

**Pipeline:** `Project` → `planChart()` = `buildLayout()` (logical rows, column
units) + `computeGeometry()` (mm, fit, legend lines) → `buildScenes()` → SVG / PPTX /
ODP. For `fit: 'merge'`, `planChart` shares rows between consecutive non-overlapping
tasks of a group (best pairs first, only as many as needed, measured with fit
'none'), then compresses if still too long. TikZ (`gantt-tex.ts`) reads layout +
geometry directly because TeX recomputes the column width from `\linewidth`; it uses
the same arrow routes (`arrows.ts`), header labels (`G.headerLabels`), label
truncation and milestone label sides. DOCX/ODT "table" form uses `table-model.ts`;
"picture" form embeds the SVG with a PNG fallback. Every table (risks, deliverables,
milestones, effort) is a `DocTable` rendered by `table-tex.ts`, `docx.ts`, `odf.ts`,
`pptx.ts`, `table-scene.ts` and `ui/TablePreview.svelte`.

**PWA:** `dist/web/index.html` is `Planner.html` plus a manifest link (inserted by
`scripts/build-web.mjs`). `main.ts` registers `sw.js` only when served over http(s)
*and* the manifest link is present. The service worker precaches the page and icons
(cache name = hash of the build), serves navigations from cache, and waits; the app
shows "A new version of Planner is ready. [Reload]", which posts `skip-waiting`.
The manifest declares `file_handlers` for `.json` (`.planner.json`), handled by
`listenForLaunchFiles()`.

### Conventions

- Periods are **1-based, inclusive** in the model (`segments[{start,end}]`,
  `milestone.period`); the layout uses **0-based column boundaries** (`from`, `to`).
  A milestone sits on the boundary at the **end** of its period.
- Colours are 6-digit hex **without `#`** everywhere in the model/themes.
- `code: undefined` = automatic; `code: ''` = no code (e.g. management WP).
- Text widths come from `layout/measure.ts`, never from the DOM, so the layout is
  identical in tests and every exporter. The SVG font stack starts with Arial
  (metric-compatible with Helvetica). SVG text is written with resolved x
  positions (no `text-anchor`) because some SVG importers ignore it.
- The fit check keeps ~1 line of slack (`geometry.ts` `slack`) because the final
  LaTeX/Word font may differ from Helvetica metrics.
- In LaTeX, labels and header text are wrapped in `\plannerfitbox{width}{…}` so a
  wider document font shrinks the text instead of overflowing.
- Labels beside bars are placed once, in `geometry.ts` (`G.barLabels`, keyed
  `row:bar`): right if there is room inside the chart and nothing is in the way,
  else left, else inside (thick bars only), else omitted. Renderers never decide
  this themselves. Milestone markers are positioned with `milestoneAnchor()`
  (themes.ts) and their label side with `G.milestoneSide`.
- Header labels (`G.headerLabels`): the longest form (label, then `alt`s) that fits
  every cell of a row. If even the shortest does not fit a one-period row, only every
  k-th period is labelled (k = 2, 4, 5, 10…) and `G.headerRoom` gives each label the
  columns up to its labelled neighbours (TeX fit box width; the DOCX/ODT table merges
  those cells, left-aligned).
- The heading stacks the author on its own line (`G.heading.stacked`) when it
  does not fit beside the title.
- Hatching (theme token `task.hatch`, the monochrome theme): one pattern per group
  (`LRow.pattern` → `hatchFor()`); SVG/PPTX/ODP draw clipped line segments
  (`hatchSegments()`), TikZ uses `patterns.meta` `Lines`, DOCX uses cell pattern
  shading (`w:shd` stripes). ODT tables have no cell patterns (tint only).
- Bars carry their owner (`LBar.owner`: task + segment, or WP) so the preview can
  map a bar back to the model; `layout/hit.ts` gives their page-mm boxes.
- pptxgenjs v4 `rectRadius` is a radius in **inches**, not a 0–1 fraction.
- Svelte 5 runes. Components mutate `store.project` directly; `App.svelte` calls
  `store.track(JSON)` in an `$effect` for undo history and autosave. A drag wraps
  its changes in `store.beginGesture()`/`endGesture()` so it is one undo step. Use
  `$state.snapshot(p)` before handing the project to exporters.
- Selection is shared: focusing a row calls `store.select()`; clicking a bar calls
  `store.select(sel, true)` (reveal), which unfolds its WP and scrolls the row into view.
- Saving: the first save and Save as open `ui/SaveDialog.svelte` (file name + optional
  password), then `saveFromDialog()`. With the File System Access API (Chrome/Edge)
  the system picker follows and later Saves write in place; without it
  (Firefox/Safari) the file is downloaded. Choosing a template ends with
  `saveProject(true)`.
- Encryption (`model/crypto.ts`): PBKDF2-SHA-256 (600 000 iterations) → AES-256-GCM,
  file `{"planner":"encrypted","version":1,…}`. The password lives only in
  `store.password` (memory). Opening asks via `ui/PasswordDialog.svelte`
  (`store.passwordPrompt`).
- The open file is remembered across reloads while the browser keeps a copy:
  `planner.file.v1` (name, localStorage) and the Chrome/Edge `FileSystemFileHandle`
  in IndexedDB (`planner`/`handles`/`current`), restored by `restoreFile()` in
  `main.ts`. `planner.unsaved.v1` records whether the autosaved copy had unsaved
  changes. Firefox/Safari cannot write files: Save downloads again under the same name.
- Unsaved changes: `store.unsaved` compares with `cleanJson` (set on open/save/
  template). New, Open and launch files go through `confirmLeave()` →
  `ui/UnsavedDialog.svelte` (Save / Save as / Discard / Cancel; `saveAndWait()` waits
  for the Save dialog). Tab/browser close can only use `beforeunload`'s browser prompt.
- Browser copy: `ui.keepCopy` (Project → Privacy and storage). `store.keepsCopy` is
  false when it is off **or** the project has a password; `persist()` then deletes
  the autosave key instead of writing. Without a copy, `beforeunload` warns when
  `store.unsaved`.
- Runes (`$state`, `$state.snapshot`…) only work in `.svelte` / `.svelte.ts` files;
  plain `.ts` modules (e.g. `store/files.ts`) must not use them.
- Deletions go through `store.removed(text, fn)`: they happen at once and show a
  notice with Undo (no `confirm()`).
- Browser storage is a convenience only (autosave + UI state, wrapped in try/catch).
  The `.planner.json` file is the user's real save. The URL hash mirrors the section
  and preview view (`#tab=plan&view=effort`) for reloads and screenshots.

### UI design system

"Bound thesis" (see `DESIGN.md`): navy cloth header and dark ground, gilt only for
current/chosen/measured (active tab, Save, selection, focus, budget rule), endpaper
neutrals, WP cards with a coloured spine, fixed tabular row cells, row tools shown on
hover/focus. Tokens live on `:root` in `ui/app.css`, redefined for dark mode under
both `@media (prefers-color-scheme: dark) :root:not([data-theme='light'])` and
`:root[data-theme='dark']` (keep the two blocks identical). The chart page is always
white. Font: Atkinson Hyperlegible Next (`@fontsource-variable`, latin + latin-ext,
imported in `main.ts`). Icons: `@lucide/svelte` only, never unicode glyphs or emoji.
No Tailwind. No side stripes on rounded cards, no gradients. Icon-only buttons need
`aria-label`. Run `npm run screenshots` and look at the result after UI changes.

### Data model changes

Bump `SCHEMA_VERSION` in `model/types.ts` and add a migration step in
`model/migrate.ts` when renaming or changing the meaning of a field. New
optional settings with defaults in `emptyProject()` need no migration: `migrate()`
fills them in (that is how `partners`, `tables`, `page.custom` and `paper` ids
beyond a4/letter arrived without a version bump). Add a test in
`tests/model.test.ts` or `tests/features.test.ts`.

Recent additions: `Project.partners: Partner[]` (short + full name),
`WorkPackage.effort: Record<partnerId, pm>` (`personMonths` is the total when there
are no partners), `Deliverable.lead`, `Project.tables` (captions of the deliverables/milestones/effort tables),
`PageSettings.paper: PaperId` + `custom {w,h}` (portrait mm), `FitStrategy 'merge'`.

### Adding a theme

Add a `Theme` object to `themes/themes.ts` (tokens only). If a new token *value*
needs drawing support, implement it in `render/scene.ts` **and**
`export/latex/gantt-tex.ts` (and check `table-model.ts`). Run `npm test`,
`npm run latex:check`, and look at `scripts/render-svg.ts --themes` output.

### Adding a table

Build a `DocTable` in `model/tables.ts` (use `sizeColumns()`), add it to `TABLES`,
`hasTable()` and `docTable()`. Every exporter, the preview and the Export checklist
pick it up; add a caption setting to `TableSettings` if it needs one.

### Adding an exporter

Consume `planChart()` (+ `buildScenes` for drawings, or `table-model.ts` /
`docTable()` for tables). Add an XML well-formedness test in
`tests/export.test.ts`, a button in `ui/tabs/ExportTab.svelte`, and render-check it
with `scripts/office-to-pdf.sh` where possible.

## Testing

- `tests/model.test.ts`: codes, validation, ops, migration, risks.
- `tests/layout.test.ts`: the EPSRC example fits on one A4 landscape page at 11 pt;
  split, compress and scale strategies; arrow routing; bar labels never leave the
  chart; heading stacking; every template × theme renders.
- `tests/features.test.ts`: paper sizes (incl. custom, LaTeX geometry), deliverable/
  milestone/effort tables and totals, the merge strategy, hatching (SVG + TikZ),
  dragging (move, resize, clamping, no drift), hit targets, migration of older files,
  duplicate.
- `tests/export.test.ts`: LaTeX bundle structure; DOCX/PPTX/ODT/ODP parts are
  well-formed XML; ODF `mimetype` first.
- `tests/ui.test.ts` (jsdom): mounts the real app; template dialog, add WP/task, fold
  a spine, move a bar with the keyboard, Tables + preview, custom paper, theme,
  simple mode, every section, risks, Undo notice, appearance.
- Visual: `scripts/check-latex.ts`, `scripts/render-svg.ts`, `scripts/office-to-pdf.sh`,
  `scripts/screenshots.mjs`.

Templates must stay **dummy data** (no real proposals, people or institutions) and
must validate with zero issues (`tests/model.test.ts` enforces it). Style
inspirations: `~/Pictures/Planner/*.jpg` (outside the repo).

## Status and roadmap

Done (v0.1):
- [x] Data model, dummy templates (EPSRC-style grant, PhD, FYP, blank), validation, undo/redo, autosave, open/save `.planner.json`
- [x] Simple (students) and complete (proposals) modes; WPs/phases, tasks with several active periods, deliverables, milestones (inline or own row), labelled events, shaded periods, cross-WP dependencies (FS/SS/FF) with cycle prevention
- [x] 8 themes (incl. Swimlanes: tinted WP lanes, dumbbell tasks, flag milestones, tag deliverables; Period tiles: one tile per period, star milestones), 7 palettes, page set-up, fit strategies, legend (symbols, milestone list, deliverable list, marker meanings, abbreviations, note)
- [x] LaTeX (TikZ) export: sty + gantt + legend + risks + matrix + example; compiles in pdflatex and LuaLaTeX for all templates × themes × orientations
- [x] DOCX / ODT (editable table or picture), PPTX / ODP (native shapes), SVG, PNG
- [x] Risk register (3×3 or 5×5, bands, columns, 4 table styles) + risk matrix; preview and all exports

Done (v0.2, 2026-12-01):
- [x] UI redesign ("Bound thesis"): cloth header with tabs, WP spine cards, fixed row cells, row menus, Undo notices, keyboard access throughout, skip link
- [x] Dark mode for the editor UI (system / light / dark; the preview page stays white)
- [x] Drag bars in the preview (move, resize either end; keyboard: arrows, Shift+arrows, Enter), one undo step per drag; selection highlighted on the page
- [x] Partners and person-months table (WP × partner, totals; per-WP total without partners)
- [x] Deliverables and milestones tables (lead, type, dissemination, due month; means of verification, now editable per milestone) in every export
- [x] "Share rows" fit strategy (T1.3/T1.4)
- [x] Hatch patterns for the monochrome theme (SVG, TikZ, PPTX/ODP, DOCX)
- [x] Paper sizes A3, A5, B5, US Legal, Tabloid and custom
- [x] Installable PWA build (`dist/web/`): manifest, offline cache, update notice, Install button, `.planner.json` file handling; save in place (File System Access) where supported
- [x] User-facing README with screenshots

Done (v0.2.2):
- [x] Optional browser copy (Privacy and storage) and password-protected project files
- [x] Save over the same file across reloads (Chrome/Edge); unsaved-changes guard on New/Open/close

Done (v0.2.3):
- [x] Weekly header labels thin out (every 2nd/4th/5th/10th week) when two-digit numbers do not fit a column

Next ideas (not started):
- [ ] Import from CSV/Excel (deliberately skipped for now)
- [x] Release workflow: pushing a `v*` tag runs `.github/workflows/release.yml` (check, test, build) and publishes `Planner.html` + `Planner-web.zip`, with notes from the matching `## vX.Y.Z` section of `CHANGELOG.md` (the job fails if it is missing); the README links to `releases/latest/download/Planner.html`. (No GitHub Pages.)
- [ ] Undo notices for the small inline deletes (deliverables, labels, abbreviations)
- [ ] Gantt "table" form in ODT with hatching (ODF tables have no cell patterns; would need a picture)

## Decisions log

- 2026-11-30: Stack = Vite + TypeScript + Svelte 5, single-file build. Rejected a
  Go binary (unsigned executables trigger OS warnings) and a Node server (needs installation).
- 2026-11-30: LaTeX uses plain TikZ generated from the layout (not pgfgantt), so
  every theme is reproduced exactly; the column width is computed by TeX from `\linewidth`.
- 2026-11-30: Word/ODT offer both an editable shaded-cell table (default) and a
  picture (SVG + PNG fallback) that keeps the dependency arrows.
- 2026-11-30: Slides (PPTX/ODP) use the page size from Style & page, so they match the preview.
- 2026-11-30: Text is measured with Helvetica AFM metrics (not the DOM) for
  deterministic layout across preview, tests and exporters.
- 2026-12-01: Removed the real proposal example the app was first modelled on; all templates are dummies.
- 2026-12-01: Bar labels can flip left or be dropped so they never run off the page.
- 2026-12-01: UI direction "Bound thesis" (navy cloth + gilt), chosen by the user
  from three sketches (`.impeccable/mocks/decision/`). Plain CSS tokens, no Tailwind;
  Lucide icons; Atkinson Hyperlegible Next bundled (legibility for non-experts).
- 2026-12-01: PWA as a second build output (`dist/web/`) rather than replacing the
  single file: a PWA needs an https origin to install, while `Planner.html` must keep
  working from a double-click. No hosting workflow; the user copies `dist/web/` to
  any static host.
- 2026-12-01: All tables share one `DocTable` model so every exporter and the preview
  render them identically; table style (`riskSettings.tableStyle`) applies to all.
- 2026-12-01: "Share rows" is a fit strategy (opt-in), not automatic, and merges only
  as many pairs as needed to fit.
- 2026-12-01: Deletions are immediate with an Undo notice instead of confirm() dialogs.
