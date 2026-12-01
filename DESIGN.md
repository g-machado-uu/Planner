---
name: Planner
description: Gantt charts, risk registers and work-plan tables for research proposals, offline in one file.
colors:
  cloth: "#1B2A44"
  cloth-raised: "#24365A"
  cloth-ink: "#EEF1F6"
  cloth-ink-muted: "#B4BED0"
  gilt: "#C8A24A"
  gilt-ink: "#7D5F18"
  gilt-ring: "#A9842E"
  desk: "#E3E6EB"
  endpaper: "#F4F5F7"
  leaf: "#FFFFFF"
  well: "#F6F7F9"
  ink: "#1A1F29"
  ink-2: "#485166"
  ink-3: "#5F687A"
  ink-4: "#8C94A3"
  action: "#24406E"
  ok: "#1F6B45"
  warn: "#8A5300"
  danger: "#B02A2A"
  page: "#FFFFFF"
typography:
  section-title:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 680
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  card-title:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "15.5px"
    fontWeight: 650
    letterSpacing: "-0.005em"
  panel-title:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 650
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 560
  spine:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 750
    letterSpacing: "0.16em"
rounded:
  r-1: "6px"
  r-2: "10px"
  r-3: "14px"
  pill: "999px"
spacing:
  unit: "4px"
  row-gap: "6px"
  panel: "16px"
  editor-gutter: "22px"
components:
  button:
    backgroundColor: "{colors.leaf}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r-1}"
    height: "32px"
    padding: "0 12px"
  button-primary:
    backgroundColor: "{colors.cloth}"
    textColor: "{colors.cloth-ink}"
    rounded: "{rounded.r-1}"
    height: "32px"
    padding: "0 12px"
  button-save:
    backgroundColor: "{colors.gilt}"
    textColor: "{colors.cloth}"
    rounded: "{rounded.r-1}"
    height: "34px"
    padding: "0 12px"
  input:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r-1}"
    height: "32px"
    padding: "0 9px"
  period-cell:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r-1}"
    height: "32px"
    width: "4.4em"
  panel:
    backgroundColor: "{colors.leaf}"
    rounded: "{rounded.r-2}"
    padding: "16px"
  wp-spine:
    textColor: "{colors.leaf}"
    width: "34px"
  status-ok:
    textColor: "{colors.ok}"
    rounded: "{rounded.pill}"
    height: "28px"
    padding: "0 11px"
---

# Design System: Planner

## Overview

**Creative North Star: "The bound thesis"**

The plan is a bound volume. A navy buckram shell holds the work, gilt marks only what is current, chosen or measured, and each work package sits on the shelf as a cloth spine stamped with its code. The editor is endpaper: cool, quiet neutrals that let the plan's own colours (the work-package palette) carry the identity. The chart page on the right is always white, in light and dark mode, because it is the printed page the funder will see.

Planner is an Operate surface for academics and students who are not IT experts, working under a deadline. Density is moderate (rows of 32 px controls with 6 px gaps; 16 px panel padding). Hierarchy comes from weight and colour more than size: one 24 px section title, then 15–16 px titles and 14 px body. Expression lives in a few precise details (the spine, the gilt underline, the budget rule), not in decoration.

Rejected: the grey SaaS sidebar-and-cards default, gradients, glass, coloured side stripes on rounded cards, emoji or unicode glyphs as icons.

**Key characteristics:**
- Navy cloth header and dark ground; gilt for the active tab, Save, selection, focus and the page-budget rule.
- Work packages as cards with a 34 px spine in the WP colour, code set vertically in tracked capitals.
- Fixed tabular cells: codes, period cells (Q3, M12, W20) and row tools sit in the same columns on every row.
- Row tools (⋯ menu) appear on hover or focus only.
- The page preview is white paper on a grey desk, with a gilt budget rule beside it.

## Colors

Two materials (navy cloth, gold gilt) on cool endpaper neutrals; everything else is the plan's own palette.

### Primary
- **Buckram navy** (#1B2A44): the header, primary buttons in light mode, the selected preview view, notices, the LaTeX snippet box. In dark mode the whole ground darkens to #0E1626.
- **Gilt** (#C8A24A): the active tab underline, Save, chosen theme/palette/fit option, the selected row (as a 16% wash, `rgba(200,162,74,0.16)`), the selection band on the page and the page-budget fill. Gilt text on endpaper uses **Gilt ink** (#7D5F18); focus rings use **Gilt ring** (#A9842E).

### Neutral
- **Desk** (#E3E6EB): behind the page preview.
- **Endpaper** (#F4F5F7): the editor background.
- **Leaf** (#FFFFFF): cards and panels.
- **Well** (#F6F7F9): inputs and period cells, slightly darker than the leaf so they read as inset.
- **Ink** (#1A1F29), **Ink 2** (#485166), **Ink 3** (#5F687A, still 4.5:1 on leaf), **Ink 4** (#8C94A3, disabled only).
- **Rules**: navy at 12% / 20% / 32% opacity, never solid grey.
- **Action** (#24406E): quiet buttons and links.

### States
- **OK** (#1F6B45 on #E2F1E8), **Warn** (#8A5300 on #FBF0DC), **Danger** (#B02A2A on #FBE6E4). Dark mode lifts these to #74C99B, #E9B866 and #F08A80 on 13% washes.

### Named rules
**The gilt rule.** Gilt marks what is current, chosen or measured, and nothing else. No gilt headings, borders or decoration.

**The white page rule.** The chart page is #FFFFFF in every appearance. Never theme it.

## Typography

**Font:** Atkinson Hyperlegible Next (variable, latin and latin-ext, bundled from `@fontsource-variable`, never loaded from the web), falling back to system-ui.
**Mono:** the system monospace stack (LaTeX snippet only).

**Character:** one legibility-first face for everything; hierarchy from weight. Numbers use tabular figures wherever they line up (codes, periods, totals, the budget).

### Hierarchy
- **Section title** (680, 24 px, 1.15, −0.015em): one per section, beside a muted one-line summary ("4 work packages · 10 tasks · 3 milestones").
- **Card title** (650, 15.5 px): work-package titles, editable in place.
- **Panel title** (650, 15 px): panel headings, with an optional right-aligned muted aside (totals).
- **Body** (400, 14 px, 1.45): fields, rows, menus.
- **Label** (560, 12.5 px, Ink 2): field labels above controls, sentence case.
- **Spine** (750, 11.5 px, 0.16em, uppercase): the WP code on the spine.

## Layout

- Header: 56 px cloth bar: brand, document title and save state, section tabs, then actions (undo, redo, New, Open, gilt Save, Install when offered, appearance).
- Work area: two columns, editor `clamp(440px, 39vw, 600px)` on the left, desk on the right. Each scrolls on its own with `overscroll-behavior: contain`.
- Below 1240 px the tabs move to a second header row (horizontally scrollable). Below 960 px editor and preview stack. Below 720 px header buttons are icons only. Task rows narrower than 380 px put the dates under the title (container query).
- Spacing: 4 px base. 6 px between controls in a row, 12 px between fields in a panel, 14 px between panels, 22 px editor gutter.

## Elevation & Depth

Light mode uses soft layered shadows with a 1 px navy ring; dark mode uses a ring only, plus one deep shadow for floating layers.

- **Lift** (`0 0 0 1px rgba(27,42,68,.08), 0 1px 2px rgba(27,42,68,.06), 0 2px 6px rgba(27,42,68,.04)`): panels, WP cards, the checks list.
- **Lift 2** (`0 0 0 1px rgba(27,42,68,.08), 0 4px 12px rgba(27,42,68,.1), 0 12px 32px rgba(27,42,68,.1)`): menus, dialogs, notices.
- **Page shadow** (`0 1px 3px rgba(0,0,0,.12), 0 8px 28px rgba(27,42,68,.14)`): the white page on the desk.
- Selected WP card: a 2 px gilt ring added to Lift.

## Shapes

Radii 6 px (controls, menu items), 10 px (cards, panels, menus), 14 px (dialogs), full pill for status and rating badges. Cards clip their spine. No borders on cards; edges come from the Lift ring.

## Components

### Buttons
- **Default:** leaf background, 1 px navy-20% border, 32 px high (28 px small), 6 px radius, weight 560. Hover darkens to the well; press scales to 0.97.
- **Primary:** navy cloth with light ink (gilt with navy ink in dark mode).
- **Save (header):** gilt with navy ink; the only gilt button.
- **Quiet:** no border, Action-blue text, washed on hover. **Icon:** 32/28 px square, Ink 3, washed on hover; danger icons turn red on hover.
- **Add (dashed):** full-width dashed button below a list ("+ Work package").

### Inputs
- 32 px, well background, 1 px navy-20% border, 6 px radius. Focus: gilt-ring border, a 3 px gilt wash and the leaf background. Labels sit above in Label type.
- Titles inside rows and cards are borderless until hovered, so the list reads as text.

### Period cell (signature)
A 4.4 em cell showing only the short period ("Q3", "M12", "W20") in tabular figures, with a chevron. A transparent native `<select>` covers it, so the open list (with calendar dates) and keyboard behaviour stay native.

### Work-package card (signature)
Leaf card with a 34 px spine in the WP colour (text colour picked for contrast) stamped vertically with the code. Clicking the spine folds the card to one line; the spine then shows the code horizontally. The header row holds the editable title, colour, settings and the ⋯ menu; a muted facts line follows ("Q1–Q6 · lead UoS · 22 person-months · 3 tasks").

### Rows
Grid of fixed columns: code (44 px; 16 px in simple mode), title, dates, details (40 px, with a muted count of hidden items), tools (28 px, visible on hover or focus). The selected row gets a gilt wash.

### Preview desk
A bar with the view switcher (Chart, then one view per table with content; the current view in cloth), the fit status pill (OK, warn or danger) and the "143 of 170 mm" budget, then zoom. The page sits on the desk with transparent hit targets over bars and markers. The selected item's rows get a gilt ring band, and a 5 px budget rule sits beside the page: gilt fill for the height used, red for overflow.

### Notices
Bottom-centre cloth toast in a persistent polite live region; optional gilt action ("Undo", "Reload"). Deletions use Undo notices instead of confirmation dialogs.

## Do's and Don'ts

### Do:
- **Do** use gilt only for current, chosen or measured things.
- **Do** keep row columns fixed so codes and dates line up down the list.
- **Do** use Lucide line icons at 15–18 px, always with an `aria-label` on icon-only buttons.
- **Do** write labels in British English, sentence case, plain words ("Short title", "Funder minimum (pt)").
- **Do** show the page's own colours untouched; the editor chrome stays neutral around them.

### Don't:
- **Don't** theme or tint the chart page; it is white in dark mode too.
- **Don't** add coloured side stripes to rounded cards; the WP spine is a full-height clipped column, not a border.
- **Don't** use unicode glyphs or emoji as icons, gradient text or glass effects.
- **Don't** load fonts, icons or scripts from the network; everything is bundled into `Planner.html`.
- **Don't** ask "Are you sure?" for reversible deletions; offer Undo.
