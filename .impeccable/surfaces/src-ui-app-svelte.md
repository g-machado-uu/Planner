---
version: 1
slug: "src-ui-app-svelte"
primary_target: "src/ui/App.svelte"
related_targets: ["src/ui"]
---

# Planner editor (app shell, all sections)

Scope: the whole editor app: header, the six sections (Project, Work plan, Risks, Tables, Style & page, Export), the live page preview and its overlay. Visitor mode: Operate.

Audience and job: academics and students (not IT experts) editing a work plan under deadline and checking it still fits the funder's page, then exporting. Constraints: offline single file and PWA, keyboard access everywhere, British English, editor left / page right, preview page stays white.

## Direction contract

THESIS: The plan is a bound volume. A navy buckram shell holds the work; gilt marks only what is current, chosen or measured; each work package is a spine on the shelf. Refuses the grey SaaS sidebar-and-cards default.

OWN-WORLD: Cloth navy (#1B2A44 family) shell and dark ground; gilt (#C8A24A family) for active section, selection, focus on cloth and the page-budget rule; cool endpaper neutrals (#F4F5F7) for the editor in light; WP colours as cloth spines. One workhorse face (Atkinson Hyperlegible Next); spine lettering as bold tracked capitals. Drawn line icons (Lucide), soft layered shadows, 6/10/14 px radii.

STORY: The visitor sees their plan and the page side by side, edits a row or drags a bar, watches the page budget respond, fixes any issue the checks list points to, and exports.

FIRST VIEWPORT: 56 px cloth header (brand, project acronym, section tabs with gilt underline, undo/redo, Open, gilt Save). Left 560 px editor: section title, mode switch, WP cards with a 34 px cloth spine stamped WP1. Right: page on a cloth-grey desk, status line "Fits on one page · 148 of 170 mm" above, gilt budget rule beside the page.

FORM: Bound thesis (bookcloth and gilt spine lettering), position 5 of 7 on the grounded list, seed:f11dcaa32150a2b8. Raises: fixed tabular cells (split-flap); focus reveals row controls (title-card wall); checks index points into the page (star atlas); running total against capacity (j-card); chosen WP burns brightest on the page (transit).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
