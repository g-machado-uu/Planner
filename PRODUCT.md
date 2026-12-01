# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Academics, PhD students and final-year students who are **not IT experts**. They
are writing a funding proposal, a PhD plan or a project report in LaTeX or Word,
and need the work plan as a chart that follows the funder's or department's
rules. They open Planner between writing sessions, often under deadline, edit
the plan, check that it still fits the page, and export it back into their
document.

## Product Purpose

Planner turns a project plan into a one-page Gantt chart, a risk register and the
tables funders ask for (deliverables, milestones, person-months), previews them
live on the real page, and exports them to LaTeX, Word, PowerPoint,
OpenDocument, SVG and PNG. Success: the chart drops into the proposal unchanged,
respects the funder's page and font-size rules, and the user never has to touch
TikZ, table cells or drawing tools.

## Positioning

Page-aware planning: every edit is measured against the real page (paper size,
margins, funder minimum font size) and the same layout drives every export, so
what is previewed is exactly what lands in the document. The LaTeX export is
included with one preamble line and follows the document's font, which general
Gantt tools cannot offer.

## Operating Context

- Used alongside a proposal document in LaTeX (Overleaf or local) or Word.
- Runs as one offline HTML file opened by double-click, and as an installable web
  app (PWA) served from a static host chosen by the user (`dist/web/`).
- The `.planner.json` file is the user's real save; browser storage is only a
  convenience autosave.
- Funder conventions: work packages (WP1), tasks (T1.2), deliverables (D2.1),
  milestones (MS3), risks (R4), person-months, quarters or months as columns.

## Capabilities and Constraints

- No network access at runtime; everything bundled. No install steps or terminals.
- British English, plain language, help tooltips on anything non-obvious, safe defaults.
- Simple mode (students) and complete mode (proposals).
- One A4 page is the norm; fitting never goes below the funder minimum font size.
- Page sizes: A4, US Letter and other standard sizes, plus a custom size.
- The editor keeps the split: editing on the left, the live page preview on the right.
- The chart preview page stays white (it is the printed page); the editor has light
  and dark appearances.

## Evidence on Hand

Dummy templates only (EPSRC-style grant, PhD plan, final-year project, blank).
No real proposals, people, institutions, testimonials or usage figures exist;
none may be invented.

## Product Principles

1. The page is the truth: show the real page and how much of it the plan uses.
2. Never make the user fight the tool: plain words, safe defaults, undo everywhere.
3. One source, every format: no exporter invents its own geometry.
4. The user's document rules win: their font, their margins, their funder's minimum.

## Accessibility & Inclusion

Users range from students to senior academics, some with low vision. Keyboard
access for every action (including moving bars), visible focus, WCAG 2.1 AA
contrast in both appearances, and respect for reduced motion.
