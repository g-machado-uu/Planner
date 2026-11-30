#!/usr/bin/env bash
# Render exported Office/ODF files to PDF with the OnlyOffice converter (x2t),
# for visual checks. Usage: scripts/office-to-pdf.sh file.docx [file.pptx ...]
# Output: <file>.pdf next to each input.
set -euo pipefail
X2T=${X2T:-/opt/onlyoffice/desktopeditors/converter/x2t}
FONTS=${ONLYOFFICE_FONTS:-$HOME/.local/share/onlyoffice/desktopeditors/data/fonts/AllFonts.js}
[ -x "$X2T" ] || { echo "OnlyOffice x2t not found at $X2T (set X2T=...)"; exit 1; }
[ -f "$FONTS" ] || { echo "Open OnlyOffice Desktop once to build its font cache ($FONTS)"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for f in "$@"; do
  in=$(realpath "$f")
  out="${in}.pdf"
  cat > "$tmp/params.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<TaskQueueDataConvert>
<m_sFileFrom>$in</m_sFileFrom>
<m_sFileTo>$out</m_sFileTo>
<m_nFormatTo>513</m_nFormatTo>
<m_sFontDir>/usr/share/fonts</m_sFontDir>
<m_sAllFontsPath>$FONTS</m_sAllFontsPath>
<m_sThemeDir>/opt/onlyoffice/desktopeditors/editors/sdkjs/slide/themes</m_sThemeDir>
</TaskQueueDataConvert>
XML
  if timeout 180 "$X2T" "$tmp/params.xml" >/dev/null 2>&1 && [ -s "$out" ]; then echo "✓ $out"; else echo "✗ $f"; fi
done
