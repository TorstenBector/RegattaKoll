import { themeSjokort } from './theme.sjokort'
import { themeVatten } from './theme.vatten'

// Temat är PER BANA (courses.mode), inte ett globalt appval som i KanDo/
// Jaktkoll — en klubb kan ha flera banor i olika lägen samtidigt. Sidor som
// inte visar en specifik bana (Login, klubbval, banlista) använder
// `theme` (= Klart vatten) som neutral standard.
export function getTheme(mode) {
  return mode === 'sjokort' ? themeSjokort : themeVatten
}

export const theme = themeVatten
