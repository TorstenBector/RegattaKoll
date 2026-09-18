import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getTheme } from '../theme'
import { loadLeaflet, OSM_TILE_URL, OSM_ATTRIBUTION, SAT_TILE_URL, SAT_ATTRIBUTION, SEAMAP_TILE_URL, SEAMAP_ATTRIBUTION } from '../lib/leaflet'
import { calcBearing, calcDistanceMeters, formatBearing, formatDistance } from '../lib/geo'
import MarkNavigator from '../components/MarkNavigator'

const KIND_LABEL = { start: 'Start', mark: 'Märke', finish: 'Mål' }
const KIND_COLOR = { start: '#2E8B57', mark: '#1B4368', finish: '#C0392B' }

function makeMarkIcon(L, mark, index) {
  const color = KIND_COLOR[mark.kind] ?? KIND_COLOR.mark
  const label = mark.kind === 'start' ? 'S' : mark.kind === 'finish' ? 'M' : String(index)
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};border:2.5px solid #E4C77A;border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:30px;height:30px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.35);cursor:pointer;"><span style="transform:rotate(45deg);color:#fff;font-weight:bold;font-size:12px;font-family:Arial,sans-serif;">${label}</span></div>`,
    iconSize: [30, 30], iconAnchor: [15, 30],
  })
}

const SWEDEN_CENTER = [62.5, 16.5]
const SWEDEN_ZOOM = 5

// Zon 2 kravet (riktning+avstånd per ben) räknas här geometriskt ur
// koordinaterna, i sort_order-ordning (start → märken → mål) — sparas
// aldrig, alltid färskt uträknat från vart bojarna faktiskt ligger just nu.
function computeLegs(marks) {
  const legs = []
  for (let i = 1; i < marks.length; i++) {
    const a = marks[i - 1]
    const b = marks[i]
    legs.push({
      from: a, to: b,
      bearing: calcBearing(a.lat, a.lon, b.lat, b.lon),
      distance: calcDistanceMeters(a.lat, a.lon, b.lat, b.lon),
    })
  }
  return legs
}

export default function CourseEditor({ courseId, onBack }) {
  const [course, setCourse] = useState(null)
  const [marks, setMarks] = useState([])
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)
  const [showNavigator, setShowNavigator] = useState(false)

  const mapDivRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef({})
  const seaLayerRef = useRef(null)

  const marksRef = useRef(marks)
  useEffect(() => { marksRef.current = marks }, [marks])

  async function load() {
    const { data: courseData, error: courseErr } = await supabase
      .from('regattakoll_courses').select('*').eq('id', courseId).single()
    if (courseErr) { setError(courseErr.message); return }
    setCourse(courseData)
    const { data: markData, error: markErr } = await supabase
      .from('regattakoll_marks').select('*').eq('course_id', courseId).order('sort_order', { ascending: true })
    if (markErr) { setError(markErr.message); return }
    setMarks(markData ?? [])
  }

  useEffect(() => { load() }, [courseId])
  useEffect(() => { loadLeaflet().then(() => setReady(true)) }, [])

  const t = getTheme(course?.mode ?? 'vatten')

  // Krav 01: "Klart vatten" är alltid startläget; "Sjökort" slås på
  // automatiskt så fort banan har minst en boj med verkliga koordinater
  // (has_location) — om inte användaren själv redan valt läge manuellt
  // (mode_is_manual). FÖRENKLING mot ursprungsspecen: specen nämner en
  // helt teoretisk banläggning utan koordinater alls (ett "bantyp"-koncept)
  // — det finns inte här ännu, varje boj kräver lat/lon redan vid
  // placering. Enklaste version för ett första varv: "har bojar" = har
  // koordinater = sjökort. Flagga till Torsten om den distinktionen visar
  // sig behövas separat.
  useEffect(() => {
    if (!course) return
    const hasLocation = marks.length > 0
    if (hasLocation === course.has_location) return
    const nextMode = course.mode_is_manual ? course.mode : (hasLocation ? 'sjokort' : 'vatten')
    supabase.from('regattakoll_courses')
      .update({ has_location: hasLocation, mode: nextMode, updated_at: new Date().toISOString() })
      .eq('id', courseId)
      .then(() => setCourse((c) => ({ ...c, has_location: hasLocation, mode: nextMode })))
  }, [marks.length, course, courseId])

  async function setManualMode(mode) {
    const { error } = await supabase.from('regattakoll_courses')
      .update({ mode, mode_is_manual: true, updated_at: new Date().toISOString() })
      .eq('id', courseId)
    if (error) { setError(error.message); return }
    setCourse((c) => ({ ...c, mode, mode_is_manual: true }))
  }

  async function addMark(lat, lon) {
    const kind = marks.length === 0 ? 'start' : 'mark'
    const name = kind === 'start' ? 'Start' : `M${marks.filter((m) => m.kind === 'mark').length + 1}`
    const { data, error } = await supabase.from('regattakoll_marks')
      .insert({ course_id: courseId, name, kind, lat, lon, sort_order: marks.length })
      .select('*').single()
    if (error) { setError(error.message); return }
    setMarks((prev) => [...prev, data])
  }

  async function updateMark(id, patch) {
    const { error } = await supabase.from('regattakoll_marks').update(patch).eq('id', id)
    if (error) { setError(error.message); return }
    setMarks((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  async function removeMark(id) {
    const { error } = await supabase.from('regattakoll_marks').delete().eq('id', id)
    if (error) { setError(error.message); return }
    setMarks((prev) => prev.filter((m) => m.id !== id))
  }

  const drawMarkers = useCallback((map) => {
    if (!map || !window.L) return
    const L = window.L
    Object.values(markersRef.current).forEach((m) => { try { map.removeLayer(m) } catch { /* already gone */ } })
    markersRef.current = {}
    let markIdx = 0
    const bounds = []
    marksRef.current.forEach((mark) => {
      if (mark.kind === 'mark') markIdx += 1
      const marker = L.marker([mark.lat, mark.lon], { icon: makeMarkIcon(L, mark, markIdx) }).addTo(map)
      markersRef.current[mark.id] = marker
      bounds.push([mark.lat, mark.lon])
    })
    if (bounds.length === 1) map.setView(bounds[0], 15)
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40] })
  }, [])

  // Init karta en gång.
  useEffect(() => {
    if (!ready || !mapDivRef.current || mapRef.current) return
    const L = window.L
    const map = L.map(mapDivRef.current).setView(SWEDEN_CENTER, SWEDEN_ZOOM)
    const osm = L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 })
    const sat = L.tileLayer(SAT_TILE_URL, { attribution: SAT_ATTRIBUTION, maxZoom: 19 })
    osm.addTo(map)
    L.control.layers({ Karta: osm, 'Satellit 🛰️': sat }).addTo(map)
    map.on('click', (e) => addMark(e.latlng.lat, e.latlng.lng))
    mapRef.current = map
    setTimeout(() => map.invalidateSize(), 100)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  // Sjökort-overlay på/av beroende på läge (krav 01) — lagd ovanpå
  // baskartorna, inte en ersättning för dem.
  useEffect(() => {
    if (!mapRef.current || !window.L || !course) return
    const L = window.L
    if (course.mode === 'sjokort' && !seaLayerRef.current) {
      seaLayerRef.current = L.tileLayer(SEAMAP_TILE_URL, { attribution: SEAMAP_ATTRIBUTION, maxZoom: 18 }).addTo(mapRef.current)
    } else if (course.mode !== 'sjokort' && seaLayerRef.current) {
      mapRef.current.removeLayer(seaLayerRef.current)
      seaLayerRef.current = null
    }
  }, [course?.mode])

  useEffect(() => { if (mapRef.current) drawMarkers(mapRef.current) }, [marks, drawMarkers])

  if (error) return <p style={{ color: 'crimson', padding: '1.5rem' }}>{error}</p>
  if (!course) return <p style={{ padding: '1.5rem', color: t.colors.textMuted }}>Laddar…</p>

  const legs = computeLegs(marks)

  if (showNavigator) {
    return <MarkNavigator marks={marks} onClose={() => setShowNavigator(false)} />
  }

  return (
    <div style={{ minHeight: '100vh', background: t.colors.bg }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.8rem 1.2rem', background: t.colors.primary, color: t.colors.textOnPrimary,
      }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'inherit', fontSize: '0.9rem', cursor: 'pointer', padding: 0 }}>
          ← Banor
        </button>
        <strong style={{ fontSize: '1.1rem' }}>⛵ {course.name}</strong>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            onClick={() => setManualMode('vatten')}
            style={{
              fontSize: '0.75rem', padding: '0.3rem 0.6rem', borderRadius: t.radius.sm, cursor: 'pointer',
              border: `1px solid ${t.colors.textOnPrimary}`,
              background: course.mode === 'vatten' ? t.colors.textOnPrimary : 'transparent',
              color: course.mode === 'vatten' ? t.colors.primaryDark : t.colors.textOnPrimary,
            }}
          >
            💧 Vatten
          </button>
          <button
            onClick={() => setManualMode('sjokort')}
            style={{
              fontSize: '0.75rem', padding: '0.3rem 0.6rem', borderRadius: t.radius.sm, cursor: 'pointer',
              border: `1px solid ${t.colors.textOnPrimary}`,
              background: course.mode === 'sjokort' ? t.colors.textOnPrimary : 'transparent',
              color: course.mode === 'sjokort' ? t.colors.primaryDark : t.colors.textOnPrimary,
            }}
          >
            🗺️ Sjökort
          </button>
        </div>
      </div>
      {!course.mode_is_manual && (
        <p style={{ fontSize: '0.75rem', color: t.colors.textMuted, textAlign: 'center', margin: '0.5rem 0 0' }}>
          Läge sätts automatiskt (Sjökort så fort en boj är utplacerad) — klicka Vatten/Sjökort ovan för att låsa det manuellt.
        </p>
      )}

      <div ref={mapDivRef} style={{ width: '100%', height: '420px', borderTop: `1px solid ${t.colors.border}`, borderBottom: `1px solid ${t.colors.border}` }} />
      <p style={{ fontSize: '0.75rem', color: t.colors.textMuted, textAlign: 'center', margin: '0.4rem 0' }}>
        Klicka på kartan för att lägga ut nästa boj (första blir Start)
      </p>

      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '0.5rem 1.2rem 2rem' }}>
        {marks.length >= 2 && (
          <button
            onClick={() => setShowNavigator(true)}
            style={{
              width: '100%', padding: '0.8rem', borderRadius: t.radius.md, border: 'none',
              background: t.colors.accent, color: t.colors.primaryDark, fontWeight: 700,
              fontSize: '1rem', cursor: 'pointer', marginBottom: '1.2rem',
            }}
          >
            🧭 Hitta till nästa boj
          </button>
        )}

        <h3 style={{ color: t.colors.primary, fontSize: '1rem', marginBottom: '0.6rem' }}>Bojar</h3>
        {marks.length === 0 ? (
          <p style={{ color: t.colors.textMuted, fontSize: '0.9rem' }}>Ingen boj utplacerad än.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {marks.map((mark, i) => {
              const leg = legs[i - 1]
              return (
                <div key={mark.id}>
                  {leg && (
                    <div style={{ fontSize: '0.75rem', color: t.colors.textMuted, textAlign: 'center', padding: '0.2rem 0', fontFamily: 'monospace' }}>
                      ↳ {formatBearing(leg.bearing)} · {formatDistance(leg.distance)}
                    </div>
                  )}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 0.8rem',
                    background: t.colors.surface, border: `1px solid ${t.colors.border}`, borderRadius: t.radius.sm,
                  }}>
                    <select
                      value={mark.kind}
                      onChange={(e) => updateMark(mark.id, { kind: e.target.value })}
                      style={{ fontSize: '0.8rem', padding: '0.25rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}` }}
                    >
                      {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                    <input
                      value={mark.name}
                      onChange={(e) => updateMark(mark.id, { name: e.target.value })}
                      style={{ flex: 1, fontSize: '0.9rem', padding: '0.35rem 0.5rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}` }}
                    />
                    {course.mode === 'sjokort' && (
                      <input
                        type="number"
                        step="0.1"
                        value={mark.depth_m ?? ''}
                        onChange={(e) => updateMark(mark.id, { depth_m: e.target.value === '' ? null : Number(e.target.value) })}
                        placeholder="Djup m"
                        title="Djup (manuellt inmatat)"
                        style={{ width: '70px', fontSize: '0.85rem', padding: '0.35rem 0.4rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}` }}
                      />
                    )}
                    <button
                      onClick={() => removeMark(mark.id)}
                      title="Ta bort"
                      style={{ background: 'none', border: 'none', color: t.colors.danger, fontSize: '1rem', cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
