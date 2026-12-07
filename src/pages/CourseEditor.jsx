import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getTheme } from '../theme'
import { loadLeaflet, OSM_TILE_URL, OSM_ATTRIBUTION, SAT_TILE_URL, SAT_ATTRIBUTION, SEAMAP_TILE_URL, SEAMAP_ATTRIBUTION } from '../lib/leaflet'
import { calcBearing, calcDistanceMeters, formatBearing, formatDistance } from '../lib/geo'
import { TEMPLATES, LEG_COLOR, legType, compassName, pointsToLegs } from '../lib/courseTemplates'
import { withDerivedLength } from '../lib/raceTime'
import MarkNavigator from '../components/MarkNavigator'
import CoursePlanner from '../components/CoursePlanner'
import CalcPreview from '../components/CalcPreview'

const KIND_LABEL = { start: 'Start', mark: 'Märke', finish: 'Mål' }
const KIND_COLOR = { start: '#2E8B57', mark: '#1B4368', finish: '#C0392B' }

function markLabel(mark, index) {
  if (mark.kind === 'start') return 'S'
  if (mark.kind === 'finish') return 'M'
  // Banmallarna numrerar märkena ("1", "2", "3") och rundar vissa två
  // gånger — visa då namnet, inte löpnumret.
  return /^\d{1,2}$/.test(mark.name ?? '') ? mark.name : String(index)
}

function makeMarkIcon(L, mark, index, ghost = false) {
  const color = KIND_COLOR[mark.kind] ?? KIND_COLOR.mark
  const label = markLabel(mark, index)
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};border:2.5px solid #E4C77A;border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:30px;height:30px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.35);cursor:pointer;opacity:${ghost ? 0.6 : 1};${ghost ? 'border-style:dashed;' : ''}"><span style="transform:rotate(45deg);color:#fff;font-weight:bold;font-size:12px;font-family:Arial,sans-serif;">${label}</span></div>`,
    iconSize: [30, 30], iconAnchor: [15, 30],
  })
}

// Vindpil: svansen där vinden kommer ifrån, spetsen dit den blåser.
function makeWindIcon(L, wind) {
  return L.divIcon({
    className: '',
    html: `<div style="width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;">
      <svg width="64" height="64" viewBox="-32 -32 64 64" style="transform:rotate(${wind}deg);filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))">
        <line x1="0" y1="-26" x2="0" y2="14" stroke="#C9972E" stroke-width="5" stroke-linecap="round"/>
        <path d="M0 26 L-10 8 L10 8 Z" fill="#C9972E"/>
        <circle cy="-26" r="5" fill="#1B4368" stroke="#fff" stroke-width="1.5"/>
      </svg></div>
      <div style="margin-top:-6px;text-align:center;font:700 11px Arial,sans-serif;color:#0F2C48;text-shadow:0 0 3px #fff,0 0 3px #fff;white-space:nowrap;pointer-events:none;">Vind ${String(wind).padStart(3, '0')}° ${compassName(wind)}</div>`,
    iconSize: [64, 80], iconAnchor: [32, 32],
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

// Ritar banan som linjer färgade per bentyp (kryss/slör/läns).
function drawCourseLines(L, group, points, wind, dashed) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (a.lat === b.lat && a.lon === b.lon) continue
    const type = legType(calcBearing(a.lat, a.lon, b.lat, b.lon), wind)
    L.polyline([[a.lat, a.lon], [b.lat, b.lon]], {
      color: LEG_COLOR[type] ?? '#1B4368', weight: dashed ? 3 : 4, opacity: 0.9,
      dashArray: dashed ? '8 8' : null, interactive: false,
    }).addTo(group)
  }
}

// Ett märke som rundas flera gånger ligger som flera rader på samma plats —
// rita bara en nål per position.
function uniqueByPosition(points) {
  const seen = new Set()
  return points.filter((p) => {
    const key = `${p.lat.toFixed(6)},${p.lon.toFixed(6)},${p.kind}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const windKey = (courseId) => `regattakoll:plan:${courseId}`

const DEFAULT_PLAN = {
  template: 'triangel', wind: 225, length: 1000,
  windSpeed: 6, sizeMode: 'length', boatClass: 'laser', targetMinutes: 45,
}

function loadPlan(courseId) {
  try {
    const saved = JSON.parse(localStorage.getItem(windKey(courseId)))
    if (saved && TEMPLATES[saved.template]) return { ...DEFAULT_PLAN, ...saved }
  } catch { /* ogiltig/saknas */ }
  return DEFAULT_PLAN
}

export default function CourseEditor({ courseId, onBack }) {
  const [course, setCourse] = useState(null)
  const [marks, setMarks] = useState([])
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)
  const [mapVersion, setMapVersion] = useState(0)
  const [showNavigator, setShowNavigator] = useState(false)
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [plan, setPlan] = useState(() => loadPlan(courseId))
  const [anchor, setAnchor] = useState(null)
  const [applying, setApplying] = useState(false)

  const mapDivRef = useRef(null)
  const mapRef = useRef(null)
  const markersLayerRef = useRef(null)
  const previewLayerRef = useRef(null)
  const seaLayerRef = useRef(null)
  const clickRef = useRef(() => {})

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
    // En tom bana öppnar banväljaren direkt.
    if (!markData?.length) setPlannerOpen(true)
  }

  useEffect(() => { load() }, [courseId])
  useEffect(() => { loadLeaflet().then(() => setReady(true)) }, [])
  useEffect(() => { localStorage.setItem(windKey(courseId), JSON.stringify(plan)) }, [plan, courseId])

  const t = getTheme(course?.mode ?? 'vatten')

  // Krav 01: "Klart vatten" är alltid startläget; "Sjökort" slås på
  // automatiskt så fort banan har minst en boj med verkliga koordinater
  // (has_location) — om inte användaren själv redan valt läge manuellt
  // (mode_is_manual).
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
    const current = marksRef.current
    const kind = current.length === 0 ? 'start' : 'mark'
    const name = kind === 'start' ? 'Start' : `M${current.filter((m) => m.kind === 'mark').length + 1}`
    const { data, error } = await supabase.from('regattakoll_marks')
      .insert({ course_id: courseId, name, kind, lat, lon, sort_order: current.length })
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

  const previewPoints = plannerOpen && anchor
    ? TEMPLATES[plan.template].build(anchor, plan.wind, plan.length)
    : null

  // Ersätter banans bojar med mallens. Ta bort först, lägg sedan in alla i
  // rundningsordning.
  async function applyTemplate() {
    if (!previewPoints) return
    setApplying(true)
    setError(null)
    const { error: delErr } = await supabase.from('regattakoll_marks').delete().eq('course_id', courseId)
    if (delErr) { setApplying(false); setError(delErr.message); return }
    const rows = previewPoints.map((p, i) => ({
      course_id: courseId, name: p.name, kind: p.kind, lat: p.lat, lon: p.lon, sort_order: i,
    }))
    const { data, error: insErr } = await supabase.from('regattakoll_marks').insert(rows).select('*')
    setApplying(false)
    if (insErr) { setError(insErr.message); return }
    setMarks((data ?? []).sort((a, b) => a.sort_order - b.sort_order))
    setPlannerOpen(false)
  }

  function openPlanner() {
    const start = marksRef.current.find((m) => m.kind === 'start')
    setAnchor(start ? { lat: start.lat, lon: start.lon } : null)
    setPlannerOpen(true)
  }

  // Klick på kartan: med banväljaren öppen flyttas startpunkten, annars
  // läggs nästa boj ut som tidigare. Via ref så att kartans lyssnare (satt
  // en gång) alltid ser aktuellt läge.
  clickRef.current = (lat, lon) => {
    if (plannerOpen) setAnchor({ lat, lon })
    else addMark(lat, lon)
  }

  const hasCourse = !!course
  // Kartan skapas när både Leaflet och kart-diven finns. Diven renderas
  // först när banan laddats (och inte när navigatorn visas), så effekten
  // måste köras om då — förut kördes den bara när Leaflet laddats, innan
  // diven fanns, och kartan blev aldrig skapad.
  useEffect(() => {
    if (!ready || !hasCourse || showNavigator || !mapDivRef.current) return
    const L = window.L
    const map = L.map(mapDivRef.current).setView(SWEDEN_CENTER, SWEDEN_ZOOM)
    const osm = L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 })
    const sat = L.tileLayer(SAT_TILE_URL, { attribution: SAT_ATTRIBUTION, maxZoom: 19 })
    osm.addTo(map)
    L.control.layers({ Karta: osm, 'Satellit 🛰️': sat }).addTo(map)
    map.on('click', (e) => clickRef.current(e.latlng.lat, e.latlng.lng))
    markersLayerRef.current = L.layerGroup().addTo(map)
    previewLayerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    setTimeout(() => map.invalidateSize(), 100)
    setMapVersion((v) => v + 1)
    return () => {
      map.remove()
      mapRef.current = null
      markersLayerRef.current = null
      previewLayerRef.current = null
      seaLayerRef.current = null
    }
  }, [ready, hasCourse, showNavigator])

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
  }, [course?.mode, mapVersion])

  // Sparade bojar + banlinjer. Zooma till banan bara när bojarna ändras.
  const drawMarkers = useCallback((fit) => {
    const map = mapRef.current
    const group = markersLayerRef.current
    if (!map || !group || !window.L) return
    const L = window.L
    group.clearLayers()
    const current = marksRef.current
    drawCourseLines(L, group, current, plan.wind, false)
    let markIdx = 0
    const bounds = []
    const indexed = current.map((m) => ({ ...m, idx: m.kind === 'mark' ? ++markIdx : 0 }))
    uniqueByPosition(indexed).forEach((mark) => {
      L.marker([mark.lat, mark.lon], { icon: makeMarkIcon(L, mark, mark.idx) }).addTo(group)
      bounds.push([mark.lat, mark.lon])
    })
    const start = current.find((m) => m.kind === 'start')
    if (start && current.length > 1) {
      L.marker([start.lat, start.lon], { icon: makeWindIcon(L, plan.wind), interactive: false, zIndexOffset: -100 })
        .addTo(group)
    }
    if (!fit) return
    if (bounds.length === 1) map.setView(bounds[0], 15)
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40] })
  }, [plan.wind])

  useEffect(() => { drawMarkers(true) }, [marks, mapVersion])
  useEffect(() => { drawMarkers(false) }, [drawMarkers])

  // Förhandsvisning av vald banmall: streckade linjer + halvgenomskinliga
  // nålar. Sparade bojar döljs medan förhandsvisningen visas.
  const previewKey = previewPoints ? JSON.stringify(previewPoints.map((p) => [p.lat, p.lon])) : ''
  useEffect(() => {
    const map = mapRef.current
    const group = previewLayerRef.current
    if (!map || !group || !window.L) return
    const L = window.L
    group.clearLayers()
    if (markersLayerRef.current) {
      if (previewPoints && map.hasLayer(markersLayerRef.current)) map.removeLayer(markersLayerRef.current)
      if (!previewPoints && !map.hasLayer(markersLayerRef.current)) markersLayerRef.current.addTo(map)
    }
    if (!previewPoints) return
    drawCourseLines(L, group, previewPoints, plan.wind, true)
    uniqueByPosition(previewPoints).forEach((p) => {
      L.marker([p.lat, p.lon], { icon: makeMarkIcon(L, p, 0, true), interactive: false }).addTo(group)
    })
    L.marker([anchor.lat, anchor.lon], { icon: makeWindIcon(L, plan.wind), interactive: false, zIndexOffset: -100 }).addTo(group)
    const bounds = L.latLngBounds(previewPoints.map((p) => [p.lat, p.lon]))
    if (!map.getBounds().pad(-0.08).contains(bounds)) map.fitBounds(bounds, { padding: [50, 50] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, mapVersion])

  if (error) return <p style={{ color: 'crimson', padding: '1.5rem' }}>{error}</p>
  if (!course) return <p style={{ padding: '1.5rem', color: t.colors.textMuted }}>Laddar…</p>

  const legs = computeLegs(marks)
  const totalDistance = legs.reduce((sum, l) => sum + l.distance, 0)

  if (showNavigator) {
    return <MarkNavigator marks={marks} onClose={() => setShowNavigator(false)} />
  }

  return (
    <div style={{ minHeight: '100vh', background: t.colors.bg }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem',
        padding: '0.8rem 1.2rem', background: t.colors.primary, color: t.colors.textOnPrimary,
      }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'inherit', fontSize: '0.9rem', cursor: 'pointer', padding: 0, flexShrink: 0 }}>
          ← Banor
        </button>
        <strong style={{ fontSize: '1.1rem', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>⛵ {course.name}</strong>
        <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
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

      <div ref={mapDivRef} style={{ width: '100%', height: 'clamp(320px, 55vh, 560px)', borderTop: `1px solid ${t.colors.border}`, borderBottom: `1px solid ${t.colors.border}` }} />
      <p style={{ fontSize: '0.75rem', color: t.colors.textMuted, textAlign: 'center', margin: '0.4rem 0' }}>
        {plannerOpen
          ? 'Klicka på kartan där startlinjen ska ligga'
          : 'Klicka på kartan för att lägga ut nästa boj (första blir Start)'}
      </p>

      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '0.5rem 1.2rem 2rem' }}>
        {plannerOpen ? (
          <>
            <CoursePlanner
              settings={plan}
              onChange={setPlan}
              anchor={anchor}
              existingCount={marks.length}
              onApply={applyTemplate}
              applying={applying}
              t={t}
            />
            {marks.length > 0 && (
              <button
                onClick={() => setPlannerOpen(false)}
                style={{ display: 'block', margin: '-0.6rem auto 1.2rem', background: 'none', border: 'none', color: t.colors.textMuted, cursor: 'pointer', fontSize: '0.85rem' }}
              >
                Avbryt – behåll nuvarande bana
              </button>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.2rem' }}>
            <button
              onClick={openPlanner}
              style={{
                flex: 1, padding: '0.8rem', borderRadius: t.radius.md, border: `1.5px solid ${t.colors.primary}`,
                background: t.colors.bg, color: t.colors.primary, fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
              }}
            >
              🧭 Välj bantyp / vrid efter vind
            </button>
            {marks.length >= 2 && (
              <button
                onClick={() => setShowNavigator(true)}
                style={{
                  flex: 1, padding: '0.8rem', borderRadius: t.radius.md, border: 'none',
                  background: t.colors.accent, color: t.colors.primaryDark, fontWeight: 700,
                  fontSize: '0.95rem', cursor: 'pointer',
                }}
              >
                ⚓ Hitta till nästa boj
              </button>
            )}
          </div>
        )}

        <CalcPreview
          legs={previewPoints
            ? pointsToLegs(previewPoints, plan.wind)
            : legs.map((l) => ({ distance: l.distance, type: legType(l.bearing, plan.wind) }))}
          windSpeed={plan.windSpeed}
          onWindSpeedChange={(ms) => setPlan((p) => withDerivedLength({ ...p, windSpeed: ms }))}
          windDir={plan.wind}
          highlight={plan.boatClass}
          courseLabel={previewPoints ? `${TEMPLATES[plan.template].label} (förhandsvisning)` : course.name}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.6rem' }}>
          <h3 style={{ color: t.colors.primary, fontSize: '1rem', margin: 0 }}>Bojar</h3>
          {legs.length > 0 && (
            <span style={{ fontSize: '0.8rem', color: t.colors.textMuted }}>
              Total banlängd <strong style={{ color: t.colors.text }}>{formatDistance(totalDistance)}</strong>
            </span>
          )}
        </div>
        {marks.length === 0 ? (
          <p style={{ color: t.colors.textMuted, fontSize: '0.9rem' }}>Ingen boj utplacerad än.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {marks.map((mark, i) => {
              const leg = legs[i - 1]
              const type = leg ? legType(leg.bearing, plan.wind) : null
              return (
                <div key={mark.id}>
                  {leg && (
                    <div style={{ fontSize: '0.75rem', color: t.colors.textMuted, textAlign: 'center', padding: '0.2rem 0', fontFamily: 'monospace' }}>
                      ↳ {formatBearing(leg.bearing)} · {formatDistance(leg.distance)}
                      {type && (
                        <span style={{
                          marginLeft: '0.5rem', padding: '0.05rem 0.45rem', borderRadius: '999px', fontFamily: 'system-ui',
                          fontWeight: 700, fontSize: '0.7rem', color: '#fff', background: LEG_COLOR[type],
                        }}>
                          {type}
                        </span>
                      )}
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
                      style={{ flex: 1, minWidth: 0, fontSize: '0.9rem', padding: '0.35rem 0.5rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}` }}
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
