// Samma CDN-laddningsmönster som Jaktkolls PassSelectorMap.jsx/PassForm.jsx/
// PassNavigator.jsx — Leaflet som global <script>, inte ett npm-beroende.
export function loadLeaflet() {
  return new Promise((resolve) => {
    if (window.L) { resolve(); return }
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(link)
    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.onload = resolve
    document.head.appendChild(script)
  })
}

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION = '© OpenStreetMap'
export const SAT_TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
export const SAT_ATTRIBUTION = '© Esri'
// OpenSeaMap — fritt, community-underhållet sjökortslager (sjömärken, djup-
// konturer där inlagda) som overlay ovanpå OSM. Bara den visuella bakgrunden
// för Sjökort-läget (krav 01) — själva djupet vid en boj är manuell
// inmatning (krav 02, beslut 2026-09-18), inte hämtat från detta lager.
export const SEAMAP_TILE_URL = 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'
export const SEAMAP_ATTRIBUTION = '© OpenSeaMap contributors'
