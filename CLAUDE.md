# Planner: working notes for Claude

Planner builds **Gantt charts** and **risk tables/matrices** for academic project
proposals, previews them live, and exports to LaTeX, Word, PowerPoint, ODT, ODP,
SVG and PNG. It is used by academics, PhD students and final-year students who are
**not IT experts**.

> Keep this file current. Whenever you change behaviour, architecture, commands,
> the data model or the roadmap, update the relevant section **in the same change**.
> The user makes all git commits and pushes; never commit or push.

## Hard constraints (do not break)

1. **One offline file.** `npm run build` produces `dist/Planner.html`: all JS/CSS
   inlined (vite-plugin-singlefile). It must work by double-clicking (file://),
   with **no network access at runtime**: no CDNs, web fonts, fetch() or workers
   loaded from URLs. Libraries must be bundled from npm.
2. **Non-technical users.** No install steps, no terminals. Plain language in the
   UI (British English), help tooltips (`ui/controls/Help.svelte`) on anything
   non-obvious, safe defaults.
3. **LaTeX output is included, never pasted.** The user adds exactly one preamble
   line (`\usepackage{<folder>/planner}`) and `\input{<folder>/gantt}` (and
   `risks`, `risk-matrix`, `gantt-legend` if used). The chart width follows
   `\linewidth` and the text uses the document font/size, so the funder's font rules
   hold. Landscape = `pdflscape` `landscape` env inside the chart file.
4. **One A4 page is the norm.** The fit logic (`layout/geometry.ts`) never goes
   below `page.minFontSizePt` when compressing; scaling or splitting is explicit.
5. **What you see is what you export.** All outputs derive from the same model →
   layout → geometry pipeline (below). Exporters must not invent their own geometry.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dev dependencies (Node 20+; developed on Node 26). |
| `npm run dev` | Vite dev server with hot reload. |
| `npm run build` | Builds `dist/Planner.html` (single file, ~0.9 MB). |
| `npm test` | Vitest: model, layout, LaTeX/Office export, jsdom UI smoke test. |
| `npm run check` | `svelte-check` (types + a11y). Must report 0 errors and 0 warnings. |
| `npm run latex:check` | Compiles every template × theme × orientation with pdflatex (`-- --lua` adds LuaLaTeX). Checks page count and overfull boxes. Set `PLANNER_TMP` to choose the temp dir. |
| `npx tsx scripts/render-svg.ts [--themes]` | Writes SVGs of every template to `scripts/out/` for visual checks (`rsvg-convert` → PNG). |
| `npx tsx scripts/export-office.ts [template] [theme]` | Writes DOCX/PPTX/ODT/ODP to `scripts/out/office/`. |
| `scripts/office-to-pdf.sh files…` | Renders Office/ODF files to PDF with OnlyOffice's `x2t` (installed on the dev machine), for visual checks. LibreOffice is not installed. |

`scripts/out/` is git-ignored scratch output.

## Architecture

```
model/   types.ts      Project and everything in it (schemaVersion!)
         defaults.ts   emptyProject(), new* factories, uid()
         codes.ts      automatic codes WP1, T1.2, D2.1, MS3, R4 (custom codes override)
         spans.ts      task / WP spans
         validate.ts   issues (timing, cycles, out of range) + wouldCycle()
         ops.ts        editor mutations (add/delete/move, unit conversion, mode)
         risk.ts       scoring, bands, riskTable() (format-neutral), riskMatrix()
         templates.ts  dummy starter projects (EPSRC-style grant, PhD, FYP), also test fixtures
         migrate.ts    JSON → current Project; fills missing settings
layout/  time.ts       header rows (years/quarters/months/weeks), captions
         gantt-layout.ts  rows, bars, markers, arrows in COLUMN units (no mm)
         geometry.ts   mm placement on the page, label widths, legend wrapping,
                       fit strategies (compress / scale / split / none)
         legend.ts     legend content (paragraphs of items)
         arrows.ts     dependency elbow routes (column + mm offset points)
         measure.ts    Helvetica AFM text widths (deterministic; no DOM)
render/  scene.ts      geometry → primitives (rect/poly/ellipse/line/text in mm)
         svg.ts        scene → SVG (preview, SVG/PNG export, DOCX/ODT pictures)
         risk-scene.ts risk table as primitives (ODP slides)
export/  latex/        bundle.ts (zip contents), gantt-tex.ts (TikZ), risk-tex.ts
                       (longtable + colortbl, TikZ matrix), escape.ts
         table-model.ts  "Gantt as table" grid shared by DOCX and ODT
         docx.ts       `docx` library; table or SVG+PNG picture; risks table
         pptx.ts       `pptxgenjs`; native shapes from the scene; risks as table
         odf.ts        hand-written ODF XML (ODT tables/pictures, ODP shapes)
         download.ts   browser download helpers, SVG→PNG via canvas
themes/  themes.ts     Gantt themes = design tokens only
         palettes.ts   colour palettes (incl. Okabe–Ito colour-blind safe)
         risk-styles.ts risk table styles
         colour.ts     hex helpers; tint(c,a) == xcolor c!a, shade(c,a) == c!a!black
store/   project.svelte.ts  the single reactive Project, undo/redo, autosave
ui/      App.svelte, Preview.svelte, RiskPreview.svelte, TemplateDialog.svelte,
         tabs/ (Project, Plan [WpCard, TaskRow, MilestoneRow], Risks, Style, Export),
         controls/ (Help, PeriodSelect, ColourInput, DepsEditor), app.css
```

**Pipeline:** `Project` → `buildLayout()` (logical rows, column units) →
`computeGeometry()` (mm, fit, legend lines) → `buildScenes()` → SVG / PPTX / ODP.
TikZ (`gantt-tex.ts`) reads layout + geometry directly because TeX recomputes the
column width from `\linewidth`; it uses the same arrow routes (`arrows.ts`), header
labels (`G.headerLabels`), label truncation and milestone label sides.
DOCX/ODT "table" form uses `table-model.ts`; "picture" form embeds the SVG with
a PNG fallback.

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
- The heading stacks the author on its own line (`G.heading.stacked`) when it
  does not fit beside the title.
- pptxgenjs v4 `rectRadius` is a radius in **inches**, not a 0–1 fraction.
- Svelte 5 runes. Components mutate `store.project` directly; `App.svelte` calls
  `store.track(JSON)` in an `$effect` for undo history and autosave. Use
  `$state.snapshot(p)` before handing the project to exporters.
- Browser storage is a convenience only (autosave + UI state, wrapped in try/catch).
  The `.planner.json` file is the user's real save.

### Data model changes

Bump `SCHEMA_VERSION` in `model/types.ts` and add a migration step in
`model/migrate.ts` when renaming or changing the meaning of a field. New
optional settings with defaults in `emptyProject()` need no migration: `migrate()`
fills them in. Add a test in `tests/model.test.ts`.

### Adding a theme

Add a `Theme` object to `themes/themes.ts` (tokens only). If a new token *value*
needs drawing support, implement it in `render/scene.ts` **and**
`export/latex/gantt-tex.ts` (and check `table-model.ts`). Run `npm test`,
`npm run latex:check`, and look at `scripts/render-svg.ts --themes` output.

### Adding an exporter

Consume `buildLayout` + `computeGeometry` (+ `buildScenes` for drawings, or
`table-model.ts` / `riskTable()` for tables). Add an XML well-formedness test in
`tests/export.test.ts`, a button in `ui/tabs/ExportTab.svelte`, and render-check it
with `scripts/office-to-pdf.sh` where possible.

## Testing

- `tests/model.test.ts`: codes, validation, ops, migration, risks.
- `tests/layout.test.ts`: the EPSRC example fits on one A4 landscape page at 11 pt;
  split, compress and scale strategies; arrow routing; bar labels never leave the
  chart; heading stacking; every template × theme renders.
- `tests/export.test.ts`: LaTeX bundle structure; DOCX/PPTX/ODT/ODP parts are
  well-formed XML; ODF `mimetype` first.
- `tests/ui.test.ts` (jsdom): mounts the real app and clicks through the main flows.
- Visual: `scripts/check-latex.ts`, `scripts/render-svg.ts`, `scripts/office-to-pdf.sh`.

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

Next ideas (not started):
- [ ] Drag bars in the preview to change dates
- [ ] Person-months table (WP × partner) export, often required by EU/UKRI
- [ ] Deliverable and milestone tables (code, title, lead, type, dissemination, month) as separate exports
- [ ] Import from CSV/Excel
- [ ] Merging task rows automatically ("T1.3/T1.4") as a fit strategy
- [ ] Hatch patterns for the monochrome theme
- [ ] Dark mode for the editor UI (the preview page stays white)
- [ ] GitHub Pages / release workflow publishing `Planner.html`
- [ ] User-facing README with screenshots

## Decisions log

- 2026-11-30: Stack = Vite + TypeScript + Svelte 5, single-file build. Rejected a
  Go binary (unsigned executables trigger OS warnings) and a Node server (needs installation).
- 2026-11-30: LaTeX uses plain TikZ generated from the layout (not pgfgantt), so
  every theme is reproduced exactly; the column width is computed by TeX from `\linewidth`.
- 2026-11-30: Word/ODT offer both an editable shaded-cell table (default) and a
  picture (SVG + PNG fallback) that keeps the dependency arrows.
- 2026-11-30: Slides (PPTX/ODP) use the page size from Style & page, so they match the preview.
- 2026-12-01: Removed the real proposal example the app was first modelled on; all templates are dummies.
- 2026-12-01: Bar labels can flip left or be dropped so they never run off the page.
- 2026-11-30: Text is measured with Helvetica AFM metrics (not the DOM) for
  deterministic layout across preview, tests and exporters.
