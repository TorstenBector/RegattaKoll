// Klart vatten-läget: rent vitt/blått, default innan en bana kopplats till
// en verklig plats (inget sjökort att visa än). Samma navy/mässing-primär
// som theme.sjokort.js — bara ytorna (bg/surface/border) skiljer sig, se
// theme.sjokort.js för resonemanget bakom färgvalen.
export const themeVatten = {
  colors: {
    primary: '#1B4368',
    primaryDark: '#0F2C48',
    primaryLight: '#4A8FBE',
    accent: '#C9972E',
    accentSoft: '#E4C77A',
    bg: '#FFFFFF',
    surface: '#EEF3F7',
    surfaceBlue: '#E2EEF6',
    text: '#12283D',
    textMuted: '#4A6478',
    textOnPrimary: '#FFFFFF',
    border: '#D3DFE8',
    success: '#2E8B57',
    danger: '#C0392B',
    warning: '#C98A1E',
  },
  shadow: {
    sm: '0 1px 3px rgba(18,40,61,0.12)',
    md: '0 4px 12px rgba(18,40,61,0.16)',
  },
  radius: {
    sm: '6px',
    md: '10px',
    lg: '16px',
  },
}
