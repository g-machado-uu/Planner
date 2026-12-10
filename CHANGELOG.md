# Changelog

All notable changes to Planner. Download the latest `Planner.html` from the
[releases page](https://github.com/g-machado-uu/Planner/releases/latest).

## v0.2.3 (2026-12-10)

### Fixed
- Weekly charts with narrow columns stopped numbering the weeks after week 9 (two-digit
  numbers did not fit one column). Planner now labels every 2nd, 4th, 5th or 10th week,
  whichever fits, in the preview and every export.

## v0.2.2 (2026-12-01)

### Added
- **Password-protected project files.** In the Save dialog, tick "Protect the file
  with a password": the file is encrypted (AES-256-GCM, PBKDF2-SHA-256) and Planner
  asks for the password when opening it. Protected projects are never kept in the
  browser.
- **Privacy and storage** (Project section): turn off "Keep a working copy in this
  browser". The copy is deleted, and Planner warns before closing with unsaved changes.
- "Open a saved project…" on the start screen.
- **Unsaved changes are never lost by accident.** Before New or Open replaces a
  project with unsaved changes, Planner asks: Save, Save as…, Discard changes or
  Cancel. Closing the tab or the browser with unsaved changes shows the browser's
  "Leave page?" warning.

### Changed
- The Save dialog (file name, optional password) now appears in every browser for a
  new project and for Save as; Chrome and Edge then ask where to put the file.
- **Save writes over the same file**, also after closing and reopening Planner, in
  Chrome, Edge and the installed app (the browser asks once for permission). Firefox
  and Safari do not let web pages write to files: there, Save downloads a new copy
  under the same name without asking again.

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
