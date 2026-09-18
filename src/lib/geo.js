// Delad mellan MarkNavigator (kompass mot nästa märke) och CourseEditor
// (riktning+avstånd per ben, krav 03) — samma formler som Jaktkolls
// PassNavigator.jsx, bara flyttade hit så båda kan använda dem utan att
// duplicera koden.

export function calcBearing(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => (r * 180) / Math.PI
  const dLon = toRad(lon2 - lon1)
  const y = Math.sin(dLon) * Math.cos(toRad(lat2))
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

export function calcDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

// Nautisk mil (1852 m) är det naturliga avståndsmåttet till sjöss — men
// korta ben (innanför en skärgårdsbana) blir svårlästa i nm ("0,3 nm"),
// så växla till meter under 500 m.
export function formatDistance(meters) {
  if (meters == null) return '—'
  if (meters < 500) return `${meters} m`
  const nm = meters / 1852
  return `${nm.toFixed(nm < 10 ? 2 : 1)} nm`
}

export function formatBearing(deg) {
  if (deg == null) return '—'
  return `${Math.round(deg).toString().padStart(3, '0')}°`
}
