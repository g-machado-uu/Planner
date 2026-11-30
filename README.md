# Planner

Planner makes Gantt charts and risk tables for research proposals, PhD plans and
final-year projects. You see the result as you type, and it fits on one A4 page.
You can export it to **LaTeX, Word, PowerPoint, OpenDocument (LibreOffice), SVG
and PNG**.

## Using Planner (no installation)

1. Download **`Planner.html`**.
2. Double-click it. It opens in your web browser (Firefox, Chrome, Edge or Safari)
   and works offline. Nothing is sent anywhere.
3. Pick a starting point (research grant, PhD plan, final-year project or blank).
4. Fill in the **Work plan**: add work packages (or phases), then tasks, deliverables
   and milestones. Use **Depends on** to link tasks, including across work packages.
5. Choose a look in **Style & page**. Set the page to match your proposal: A4,
   portrait or landscape, margins and the funder's minimum font size. The badge
   above the preview tells you whether the chart fits on one page.
6. Add your **Risks** if you need a risk register or risk matrix.
7. Use **Export** to download the format you need.

Your work is kept in the browser automatically. Use **Save** to keep a
`.planner.json` file that you can reopen later or send to a colleague with **Open…**.

### LaTeX

The LaTeX export is a `.zip` with a `planner` folder. Copy the folder next to your
main `.tex` file. Then add one line to the preamble:

```latex
\usepackage{planner/planner}
```

and put the chart where you want it:

```latex
\input{planner/gantt}
\input{planner/risks}   % if you exported a risk table
```

The chart fills the text width and uses your document's font and size. A landscape
chart goes on its own rotated page inside a portrait document. `example-main.tex` in
the zip is a complete example.

### Word and OpenDocument

Choose **Editable table** to get a table with shaded cells that co-applicants can
edit. Choose **Picture** to get an exact copy of the preview, including the
dependency arrows.

## For developers

```sh
npm install
npm run dev        # live development
npm test           # unit, export and UI tests
npm run build      # → dist/Planner.html (single self-contained file)
```

See `CLAUDE.md` for the architecture, conventions and roadmap.
