/**
 * Shared Light & Dark theme palettes for PDFKit generators,
 * matching the Mess Manager web app's Sage Green & Cream (light)
 * and Deep Forest & Warm Sand (dark) themes.
 */
export function getPdfPalette(theme = 'light') {
  if (theme === 'dark') {
    return {
      isDark: true,
      pageBg: '#1c241b',
      surface: '#242e23',
      surfaceAlt: '#2b3629',
      headerBg: '#2f3e2d',
      headerText: '#f3efe0',
      headerSub: '#c8d6c3',
      accent: '#8cb886',
      accentSoft: '#2e402c',
      text: '#ede8d5',
      textMuted: '#a6b0a0',
      border: '#3a4738',
      tableHeaderBg: '#2f3e2d',
      tableHeaderText: '#f3efe0',
      rowAltBg: '#222b21',
      pos: '#6ee7b7',
      neg: '#fca5a5',
      warn: '#fcd34d',
      badgeBg: '#364934',
      badgeText: '#d1edd3',
    };
  }

  return {
    isDark: false,
    pageBg: '#ffffff',
    surface: '#f6f8f5',
    surfaceAlt: '#eef3ec',
    headerBg: '#3e5039',
    headerText: '#ffffff',
    headerSub: '#d1edd3',
    accent: '#3e5039',
    accentSoft: '#d1edd3',
    text: '#1f2920',
    textMuted: '#5b685a',
    border: '#d5dfd3',
    tableHeaderBg: '#3e5039',
    tableHeaderText: '#ffffff',
    rowAltBg: '#f4f7f3',
    pos: '#15803d',
    neg: '#b91c1c',
    warn: '#b45309',
    badgeBg: '#d1edd3',
    badgeText: '#2f3e2d',
  };
}

/**
 * Paint full-page background for dark mode (or light mode if needed)
 * and automatically paint any newly added pages.
 */
export function attachPdfThemeBackground(doc, palette) {
  if (!palette.isDark) return;

  const paint = () => {
    doc.save();
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(palette.pageBg);
    doc.restore();
  };

  paint();
  doc.on('pageAdded', paint);
}
