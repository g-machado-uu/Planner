# Planner

Planner makes the work-plan figures and tables for research proposals, PhD plans and
final-year projects: a **Gantt chart**, a **risk register** and the **deliverables,
milestones and person-months tables** that funders ask for. You see the page as you
type, and Planner tells you whether it still fits on one page at the funder's minimum
font size. Export to **LaTeX, Word, PowerPoint, OpenDocument (LibreOffice), SVG and
PNG**.

It runs in your web browser, works offline and sends nothing anywhere.

**AI Disclosure -** This project was completely and entirely written by Claude Opus 5.5 under my guidance and supervision.
![The work plan on the left, the printed page on the right](docs/screenshots/work-plan.png)

## Getting Planner

There are two ways, and they are the same app.

- **One file, nothing to install.** Download
  **[`Planner.html`](https://github.com/g-machado-uu/Planner/releases/latest/download/Planner.html)**
  (latest release) and double-click it.
  It opens in Firefox, Chrome, Edge or Safari and works offline. Keep it with your
  proposal or send it to a co-applicant.
- **As an app on your computer.** If Planner is published on a website (for
  example your department's), open that address in Chrome or Edge and click
  **Install** in Planner's top bar, or the install icon in the address bar. Planner
  then has its own window and appears in your applications menu (Start menu,
  Launchpad, GNOME/KDE launcher). It still works offline. Installed Planner can also
  open `.planner.json` files straight from your file manager.

## A quick tour

1. **Pick a starting point:** research grant, PhD plan, final-year project or blank.
   Every example is dummy data, so replace it freely.

   ![Start a new plan](docs/screenshots/new.png)

2. **Work plan.** Add work packages (or phases), tasks, deliverables and milestones.
   Each work package is a card with a coloured spine; click the spine to fold it.
   _Simple_ mode is a plain list of tasks and deadlines, ideal for students;
   _Complete_ mode adds numbering, deliverables and leads, as funders expect.

   ![Simple mode for student projects](docs/screenshots/student.png)

3. **Edit on the page.** Drag a bar on the preview to move it, or drag its ends to
   change its dates. A tooltip shows the dates, and Esc cancels. You can also use
   the keyboard: Tab to a bar, then the arrow keys move it, Shift + arrows change
   its end, and Enter opens it in the editor. Whatever you are editing is
   highlighted on the page.

   ![The selected task is highlighted on the page](docs/screenshots/selected.png)

4. **Does it fit?** The badge above the page says _Fits on one page_ or _Too long
   by … mm_, with the space used ("143 of 170 mm"). A gold rule beside the page
   shows the same thing. Notes under the badge point to anything to fix. In
   **Style & page → If it does not fit**, Planner can let short tasks that follow
   each other share a row ("T1.3/T1.4"), tighten rows and reduce the font (never
   below the funder's minimum), shrink the chart, or split it over pages.

   ![Too long: the notes and the red end of the page rule](docs/screenshots/checks.png)

5. **Risks and tables.** Add risks with likelihood, impact and mitigation (3 or 5
   levels, with an optional risk matrix). In **Tables**, enter person-months per work
   package and partner. Totals add up as you type, and the deliverables and
   milestones tables are built from the plan.

   ![Person-months by partner](docs/screenshots/tables.png)

6. **Style & page.** Eight looks (including _Monochrome print_ with hatched bars for
   black-and-white printing), colour palettes including a colour-blind-safe one,
   and the page: A4, A3, A5, B5, US Letter, US Legal, Tabloid or **any custom size**,
   portrait or landscape, margins and font sizes.

   ![Looks and colours](docs/screenshots/style.png)

7. **Export.** Tick what you need (chart, risks, deliverables, milestones,
   person-months) and pick a format.

   ![Export](docs/screenshots/export.png)

Planner also has a **dark mode** (the sun/moon button; the page itself stays white,
as it will be printed), and it works on tablets and phones.

![Dark mode](docs/screenshots/work-plan-dark.png)

## Saving your work

By default Planner also keeps a working copy of your plan in the browser (local
storage on your computer, never sent anywhere), so closing the tab loses nothing.
That copy is tied to the browser and to where `Planner.html` sits, which is why
replacing the file with a new version keeps your work. To turn it off, untick
**Keep a working copy in this browser** in **Project → Privacy and storage**. The
copy is deleted at once, and Planner then warns you before closing with unsaved
changes.

**Password protection.** In the Save dialog, tick **Protect the file with a
password**. The `.planner.json` file is then encrypted (AES-256-GCM with a
PBKDF2-SHA-256 key, built into your browser) and Planner asks for the password when
you open it. A protected project is never kept in the browser. Planner cannot
recover a forgotten password.

When you start a new project, Planner first asks for a file name. **Save** then
keeps your `.planner.json` file up to date, and **Save as** (Export section, or
**Ctrl+Shift+S**) saves under a new name. Reopen it with **Open**, or send it to a
colleague.

- In **Chrome and Edge** you choose the folder, and later Saves write over the same
  file, also after you close and reopen Planner (the browser asks once for permission).
- In **Firefox and Safari** the file goes to your downloads folder, and each Save
  writes a new copy. To pick the folder every time, turn on *Always ask you where to
  save files* in Firefox (Settings → General → Files and Applications), or the
  equivalent download setting in your browser.

If you try to start a new plan or open another one while there are unsaved changes,
Planner asks whether to **Save**, **Save as…** or **Discard changes**. Closing the tab
or browser with unsaved changes shows the browser's own "Leave page?" warning
(browsers do not allow custom buttons there).

Deleted something by mistake? Click **Undo** in the notice that appears, or press
**Ctrl+Z**.

## LaTeX

The LaTeX export is a `.zip` with a `planner` folder. Copy the folder next to your
main `.tex` file and add one line to the preamble:

```latex
\usepackage{planner/planner}
```

Then put each item where you want it:

```latex
\input{planner/gantt}
\input{planner/risks}          % risk register (and planner/risk-matrix)
\input{planner/deliverables}   % list of deliverables
\input{planner/milestones}     % list of milestones
\input{planner/effort}         % person-months
```

The Export section shows exactly these lines for what you ticked. The chart fills
the text width and uses your document's font and size, so the funder's font rules
still hold. A landscape chart goes on its own rotated page inside a portrait
document. `example-main.tex` in the zip is a complete example that compiles with
pdfLaTeX or LuaLaTeX.

## Word, OpenDocument and slides

For documents, choose **Editable table** (shaded cells that co-applicants can edit)
or **Picture** (an exact copy of the preview, including dependency arrows). The
tables follow the chart, numbered and captioned. Slides use the page size from
Style & page and put each table on its own slide.

## On phones

![Planner on a phone](docs/screenshots/phone.png)

## For developers

```sh
npm install
npm run dev        # live development
npm test           # model, layout, export and UI tests
npm run check      # types and accessibility (must be clean)
npm run build      # → dist/Planner.html (one offline file)
                   #   and dist/web/ (installable version for any static host)
```

To release: bump `version` in `package.json`, add a `## vX.Y.Z` section to
`CHANGELOG.md` (it becomes the release notes), commit, then
`git tag v0.2.0 && git push origin v0.2.0`. The Release workflow
(`.github/workflows/release.yml`) checks, tests, builds and publishes a GitHub
release with `Planner.html` and `Planner-web.zip` (the contents of `dist/web/`).

To publish the installable version, copy the contents of `dist/web/` to any static
web host that serves HTTPS (a university web space, GitHub Pages, Netlify…). Nothing
else is needed: the folder holds the app, its manifest, icons and offline cache.

The screenshots in this README come from `node scripts/screenshots.mjs` (headless
Firefox) after a build. See `CLAUDE.md` for the architecture, conventions and
roadmap, and `DESIGN.md` for the visual design system.
