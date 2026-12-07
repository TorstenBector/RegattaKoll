// Uppskattad seglingstid utifrån banans ben, vindstyrka och båttyp.
//
// Förenklad fartmodell: per båttyp en tabell med fart i knop vid olika
// vindstyrkor (m/s) för de tre bentyperna. Kryss och läns anges som VMG —
// fart rakt mot märket inklusive slag/gippar — så att benets raka avstånd
// kan delas direkt med farten. Slör är vanlig båtfart. Värdena är grova
// erfarenhetsvärden för klubbsegling, inte riktiga polardiagram: justera
// tabellerna när ni har egna tider att jämföra med.

import { templateLegs } from './courseTemplates'

export const WIND_POINTS = [2, 4, 6, 8, 10, 12]

export const BOAT_CLASSES = {
  optimist: {
    label: 'Optimist',
    Kryss: [1.2, 1.9, 2.4, 2.6, 2.6, 2.5],
    Slör: [2.0, 3.0, 3.8, 4.3, 4.5, 4.5],
    Läns: [1.4, 2.2, 2.8, 3.2, 3.5, 3.6],
  },
  laser: {
    label: 'Laser/ILCA',
    Kryss: [1.8, 2.8, 3.5, 3.8, 3.9, 3.9],
    Slör: [3.0, 4.6, 5.8, 6.8, 7.5, 8.0],
    Läns: [2.0, 3.2, 4.2, 5.0, 5.8, 6.3],
  },
  hbat: {
    label: 'H-båt',
    Kryss: [1.8, 3.0, 3.8, 4.2, 4.4, 4.4],
    Slör: [3.0, 4.8, 5.8, 6.3, 6.6, 6.8],
    Läns: [2.0, 3.4, 4.4, 5.0, 5.4, 5.6],
  },
  express: {
    label: 'Express',
    Kryss: [2.0, 3.2, 4.0, 4.4, 4.6, 4.6],
    Slör: [3.2, 5.0, 6.2, 6.8, 7.2, 7.5],
    Läns: [2.2, 3.6, 4.6, 5.3, 5.8, 6.1],
  },
}

// Tid som går förlorad vid varje märkesrundning (minuter).
const ROUNDING_MIN = 0.3

export function speedKnots(classKey, type, windMs) {
  const table = BOAT_CLASSES[classKey]?.[type]
  if (!table) return null
  const w = Math.min(Math.max(windMs, WIND_POINTS[0]), WIND_POINTS[WIND_POINTS.length - 1])
  for (let i = 1; i < WIND_POINTS.length; i++) {
    if (w <= WIND_POINTS[i]) {
      const f = (w - WIND_POINTS[i - 1]) / (WIND_POINTS[i] - WIND_POINTS[i - 1])
      return table[i - 1] + f * (table[i] - table[i - 1])
    }
  }
  return table[table.length - 1]
}

// legs: [{ distance (m), type ('Kryss'|'Slör'|'Läns') }] — ben med noll
// längd (samma märke två gånger) räknas inte.
export function courseMinutes(legs, classKey, windMs) {
  const real = legs.filter((l) => l.distance > 0 && l.type)
  if (!real.length) return null
  const sailing = real.reduce((sum, l) => sum + (l.distance / 1852 / speedKnots(classKey, l.type, windMs)) * 60, 0)
  return sailing + ROUNDING_MIN * (real.length - 1)
}

// Banans tid är linjär i kryssbenets längd (alla ben skalar med den), plus
// en fast tid för rundningarna. Räkna därför tiden för 1000 m och lös ut
// längden som ger önskad tid.
export function lengthForMinutes(buildLegs, classKey, windMs, targetMin) {
  const ref = 1000
  const legs = buildLegs(ref)
  const real = legs.filter((l) => l.distance > 0 && l.type)
  const fixed = ROUNDING_MIN * (real.length - 1)
  const total = courseMinutes(legs, classKey, windMs)
  if (!total || total <= fixed) return null
  return Math.round(((targetMin - fixed) / (total - fixed)) * ref)
}

const MIN_LENGTH = 100
const MAX_LENGTH = 9260 // 5 nm

// Banplanens tidsläge: kryssbenets längd följer alltid av önskad tid,
// båttyp, vindstyrka och bantyp — räknas om vid varje ändring.
export function withDerivedLength(plan) {
  // Halvskriven tid (tomt fält, "6" på väg mot "60") behåller förra längden.
  if (plan.sizeMode !== 'time' || !(plan.targetMinutes >= 5)) return plan
  const len = lengthForMinutes((L) => templateLegs(plan.template, L), plan.boatClass, plan.windSpeed, plan.targetMinutes)
  if (len == null) return plan
  return { ...plan, length: Math.min(Math.max(len, MIN_LENGTH), MAX_LENGTH) }
}

export function formatMinutes(min) {
  if (min == null || !Number.isFinite(min)) return '—'
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}
