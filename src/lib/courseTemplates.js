// Banmallar: geometrin räknas ut från en startpunkt, vindriktning (varifrån
// vinden blåser, grader) och kryssbenets längd. Bojarna sparas sedan som
// vanliga regattakoll_marks i rundningsordning — ett märke som rundas två
// gånger (t.ex. kryssmärket i en triangelbana) blir två rader med samma
// position, så att computeLegs() i CourseEditor ger rätt ben.

import { calcBearing, calcDistanceMeters } from './geo'

const R = 6371000
const toRad = (d) => (d * Math.PI) / 180
const toDeg = (r) => (r * 180) / Math.PI

export function destinationPoint(lat, lon, bearingDeg, distanceM) {
  const d = distanceM / R
  const th = toRad(bearingDeg)
  const p1 = toRad(lat)
  const l1 = toRad(lon)
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(th))
  const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))
  return { lat: toDeg(p2), lon: ((toDeg(l2) + 540) % 360) - 180 }
}

const norm = (deg) => ((deg % 360) + 360) % 360

// Vinkeln mellan benets kurs och vindens riktning avgör bentypen.
export function legType(bearing, windFrom) {
  if (windFrom == null || bearing == null) return null
  let twa = Math.abs(norm(bearing - windFrom))
  if (twa > 180) twa = 360 - twa
  if (twa < 70) return 'Kryss'
  if (twa < 140) return 'Slör'
  return 'Läns'
}

export const LEG_COLOR = { Kryss: '#C0392B', Slör: '#C98A1E', Läns: '#2E8B57' }

export const TEMPLATES = {
  triangel: {
    label: 'Triangelbana',
    legs: 'Kryss · Slör · Slör · Kryss · Läns',
    // Kryssmärke 1 rakt upp i vind, lämärke 3 strax nedanför starten och
    // slörmärke 2 ute till babord (vänster sett mot vinden), så att
    // märkena rundas om babord.
    build: (start, wind, len) => {
      const m1 = destinationPoint(start.lat, start.lon, wind, len)
      const m3 = destinationPoint(start.lat, start.lon, wind + 180, len * 0.1)
      const mid = destinationPoint(m3.lat, m3.lon, wind, len * 0.55)
      const m2 = destinationPoint(mid.lat, mid.lon, wind - 90, len * 1.1 * Math.sin(Math.PI / 3) * 0.75)
      return [
        { kind: 'start', name: 'Start', ...start },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'mark', name: '2', ...m2 },
        { kind: 'mark', name: '3', ...m3 },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'mark', name: '3', ...m3 },
        { kind: 'finish', name: 'Mål', ...start },
      ]
    },
  },
  krysslans: {
    label: 'Kryss–Läns',
    legs: 'Kryss · Läns · Kryss · Läns',
    build: (start, wind, len) => {
      const m1 = destinationPoint(start.lat, start.lon, wind, len)
      const m3 = destinationPoint(start.lat, start.lon, wind + 180, len * 0.1)
      return [
        { kind: 'start', name: 'Start', ...start },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'mark', name: '3', ...m3 },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'finish', name: 'Mål', ...start },
      ]
    },
  },
  kryss: {
    label: 'Kryss–Slör–Kryss–Läns',
    legs: 'Kryss · Slör · Kryss · Läns',
    // Kortare variant av triangeln: ett varv med slör ut till märke 2,
    // tillbaka upp till 1 och länsen hem.
    build: (start, wind, len) => {
      const m1 = destinationPoint(start.lat, start.lon, wind, len)
      const mid = destinationPoint(start.lat, start.lon, wind, len * 0.35)
      const m2 = destinationPoint(mid.lat, mid.lon, wind - 90, len * 0.5)
      return [
        { kind: 'start', name: 'Start', ...start },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'mark', name: '2', ...m2 },
        { kind: 'mark', name: '1', ...m1 },
        { kind: 'finish', name: 'Mål', ...start },
      ]
    },
  },
}

// Punkter i rundningsordning → ben med längd och bentyp.
export function pointsToLegs(points, wind) {
  const legs = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const bearing = calcBearing(a.lat, a.lon, b.lat, b.lon)
    legs.push({ distance: calcDistanceMeters(a.lat, a.lon, b.lat, b.lon), bearing, type: legType(bearing, wind) })
  }
  return legs
}

// Mallens ben för ett givet kryssben, oberoende av plats (bentyperna beror
// bara på vinkeln mot vinden).
export function templateLegs(templateKey, length) {
  const wind = 0
  return pointsToLegs(TEMPLATES[templateKey].build({ lat: 58, lon: 12 }, wind, length), wind)
}

const COMPASS = ['N', 'NNO', 'NO', 'ONO', 'O', 'OSO', 'SO', 'SSO', 'S', 'SSV', 'SV', 'VSV', 'V', 'VNV', 'NV', 'NNV']
export function compassName(deg) {
  return COMPASS[Math.round(norm(deg) / 22.5) % 16]
}
export { norm as normalizeDeg }
