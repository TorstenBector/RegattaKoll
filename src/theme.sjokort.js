// Sjökort-läget: parmentbakgrund, kallare ton än Jaktkolls gröna tema.
// Färgvärden direkt från specen (Artifact "RegattaKoll", 2026-08-25) —
// primary/primaryDark/primaryLight är samma hue-rotation från Jaktkolls
// grönt (#2D6A2D/#1A3A1A/#3D8B3D) till navyblått; accent (mässing/guld)
// rörs INTE — det är tråden som binder ihop appfamiljen visuellt.
export const themeSjokort = {
  colors: {
    primary: '#1B4368',
    primaryDark: '#0F2C48',
    primaryLight: '#4A8FBE',
    accent: '#C9972E',
    accentSoft: '#E4C77A',
    bg: '#F0E8D2',
    surface: '#E6DCC0',
    surfaceBlue: '#D8E3E6',
    text: '#12283D',
    textMuted: '#4A6478',
    textOnPrimary: '#E4C77A',
    border: '#C3B58E',
    success: '#2E8B57',
    danger: '#C0392B',
    warning: '#C98A1E',
  },
  shadow: {
    sm: '0 1px 3px rgba(18,40,61,0.15)',
    md: '0 4px 12px rgba(18,40,61,0.20)',
  },
  radius: {
    sm: '6px',
    md: '10px',
    lg: '16px',
  },
}
