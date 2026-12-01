# Changelog

All notable changes to Planner. Download the latest `Planner.html` from the
[releases page](https://github.com/g-machado-uu/Planner/releases/latest).

## v0.2.1 (2026-12-01)

### Fixed
- **Save did nothing.** Clicking Save (or pressing Ctrl+S) failed silently, so no
  `.planner.json` file was written. Saving works again in every browser.

### Changed
- A new project now asks for a file name first, right after you pick a template.
- **Save as** is available in every browser (Export section, or Ctrl+Shift+S).
- In Firefox and Safari, which do not let web pages open the system save dialog,
  Planner shows its own Save dialog with a file name field and explains how to make
  the browser ask for a folder each time. Chrome and Edge still use the system
  dialog and save in place.

## v0.2.0 (2026-12-01)

### Added
- New interface ("Bound thesis" design) with dark mode; the chart page stays white.
- Drag bars on the page to move them or change their dates (also with the keyboard).
- Partners and a person-months table; deliverables and milestones tables. All
  tables preview live and export to LaTeX, Word, OpenDocument and slides.
- "Let tasks share a row" fit option (T1.3/T1.4).
- Hatched bars in the Monochrome print look.
- Paper sizes A3, A5, B5, US Legal, Tabloid and custom.
- Installable version (`Planner-web.zip`) for any HTTPS web space: own window,
  works offline, opens `.planner.json` files.
- Undo notices after deleting something.
