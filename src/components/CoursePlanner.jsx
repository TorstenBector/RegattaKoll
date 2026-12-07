import { useRef } from 'react'
import { TEMPLATES, compassName, normalizeDeg, templateLegs } from '../lib/courseTemplates'
import { formatDistance } from '../lib/geo'
import { BOAT_CLASSES, courseMinutes, formatMinutes, withDerivedLength } from '../lib/raceTime'

// Banväljare: bantyp, vindriktning (dra i kompassen eller använd knapparna)
// och banans storlek — antingen kryssbenets längd direkt, eller önskad
// seglingstid för en båttyp vid given vindstyrka (då räknas längden ut).
// Själva förhandsvisningen ritas på kartan i CourseEditor; den här panelen
// äger bara inställningarna.

function WindDial({ value, onChange, t }) {
  const ref = useRef(null)

  function angleFromEvent(e) {
    const r = ref.current.getBoundingClientRect()
    const x = e.clientX - (r.left + r.width / 2)
    const y = e.clientY - (r.top + r.height / 2)
    return normalizeDeg(Math.round((Math.atan2(x, -y) * 180) / Math.PI))
  }

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    onChange(angleFromEvent(e))
  }
  function onPointerMove(e) {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    onChange(angleFromEvent(e))
  }

  const ticks = Array.from({ length: 36 }, (_, i) => i * 10)
  return (
    <svg
      ref={ref}
      viewBox="-60 -60 120 120"
      width="118"
      height="118"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      style={{ touchAction: 'none', cursor: 'grab', flexShrink: 0 }}
      role="slider"
      aria-label="Vindriktning"
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={value}
    >
      <circle r="56" fill={t.colors.surfaceBlue} stroke={t.colors.border} strokeWidth="1.5" />
      {ticks.map((d) => (
        <line
          key={d}
          x1="0" y1={d % 90 === 0 ? -46 : -50} x2="0" y2="-55"
          stroke={t.colors.textMuted} strokeWidth={d % 90 === 0 ? 1.6 : 0.7}
          transform={`rotate(${d})`}
        />
      ))}
      {['N', 'O', 'S', 'V'].map((l, i) => (
        <text
          key={l}
          x={Math.sin((i * Math.PI) / 2) * 37}
          y={-Math.cos((i * Math.PI) / 2) * 37 + 4}
          textAnchor="middle" fontSize="11" fontWeight="700" fill={t.colors.primary}
          style={{ userSelect: 'none' }}
        >
          {l}
        </text>
      ))}
      {/* Pilen pekar dit vinden blåser, med svansen där den kommer ifrån. */}
      <g transform={`rotate(${value})`}>
        <line x1="0" y1="-50" x2="0" y2="20" stroke={t.colors.accent} strokeWidth="4" strokeLinecap="round" />
        <path d="M0 30 L-9 14 L9 14 Z" fill={t.colors.accent} />
        <circle cy="-50" r="5" fill={t.colors.primary} stroke="#fff" strokeWidth="1.5" />
      </g>
      <circle r="3" fill={t.colors.primary} />
    </svg>
  )
}

export default function CoursePlanner({ settings, onChange, anchor, existingCount, onApply, applying, t }) {
  const { template, wind, length, sizeMode, boatClass, windSpeed, targetMinutes } = settings
  const set = (patch) => onChange(withDerivedLength({ ...settings, ...patch }))
  const legs = templateLegs(template, length)
  const total = legs.reduce((s, l) => s + l.distance, 0)
  const estimate = courseMinutes(legs, boatClass, windSpeed)
  const clamped = sizeMode === 'time' && targetMinutes >= 5 && estimate != null && Math.abs(estimate - targetMinutes) > 1

  const chip = (active) => ({
    padding: '0.45rem 0.8rem', borderRadius: '999px', cursor: 'pointer', fontSize: '0.85rem',
    border: `1.5px solid ${active ? t.colors.primary : t.colors.border}`,
    background: active ? t.colors.primary : t.colors.bg,
    color: active ? '#fff' : t.colors.text, fontWeight: active ? 700 : 500,
  })
  const small = {
    padding: '0.3rem 0.55rem', borderRadius: t.radius.sm, cursor: 'pointer', fontSize: '0.8rem',
    border: `1px solid ${t.colors.border}`, background: t.colors.bg, color: t.colors.text,
  }

  return (
    <div style={{
      background: t.colors.surface, border: `1px solid ${t.colors.border}`, borderRadius: t.radius.md,
      padding: '1rem', marginBottom: '1.2rem', boxShadow: t.shadow.sm,
    }}>
      <h3 style={{ color: t.colors.primary, fontSize: '1rem', margin: '0 0 0.7rem' }}>🧭 Banväljare</h3>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.4rem' }}>
        {Object.entries(TEMPLATES).map(([key, tpl]) => (
          <button key={key} type="button" onClick={() => set({ template: key })} style={chip(template === key)}>
            {tpl.label}
          </button>
        ))}
      </div>
      <p style={{ fontSize: '0.75rem', color: t.colors.textMuted, margin: '0 0 1rem' }}>
        Ben: {TEMPLATES[template].legs}
      </p>

      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <WindDial value={wind} onChange={(w) => set({ wind: w })} t={t} />
        <div style={{ flex: 1, minWidth: '150px' }}>
          <p style={{ margin: '0 0 0.3rem', fontSize: '0.8rem', color: t.colors.textMuted }}>Vind från</p>
          <p style={{ margin: '0 0 0.5rem', fontSize: '1.5rem', fontWeight: 800, color: t.colors.primary, fontFamily: 'monospace' }}>
            {String(wind).padStart(3, '0')}° <span style={{ fontSize: '1rem', fontFamily: 'system-ui' }}>{compassName(wind)}</span>
          </p>
          <div style={{ display: 'flex', gap: '0.3rem', marginBottom: '0.8rem', flexWrap: 'wrap' }}>
            <button type="button" style={small} onClick={() => set({ wind: normalizeDeg(wind - 10) })}>⟲ 10°</button>
            <button type="button" style={small} onClick={() => set({ wind: normalizeDeg(wind - 1) })}>−1°</button>
            <button type="button" style={small} onClick={() => set({ wind: normalizeDeg(wind + 1) })}>+1°</button>
            <button type="button" style={small} onClick={() => set({ wind: normalizeDeg(wind + 10) })}>10° ⟳</button>
          </div>
          <label style={{ display: 'block', fontSize: '0.8rem', color: t.colors.textMuted, marginBottom: '0.2rem' }}>
            Vindstyrka: <strong style={{ color: t.colors.text }}>{windSpeed} m/s</strong>
          </label>
          <input
            type="range" min="2" max="12" step="1" value={windSpeed}
            onChange={(e) => set({ windSpeed: Number(e.target.value) })}
            style={{ width: '100%', accentColor: t.colors.primary }}
            aria-label="Vindstyrka i meter per sekund"
          />
        </div>
      </div>

      {/* Banans storlek */}
      <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: `1px solid ${t.colors.border}` }}>
        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.8rem' }}>
          <button type="button" onClick={() => set({ sizeMode: 'length' })} style={{ ...chip(sizeMode !== 'time'), flex: 1 }}>
            📏 Ange längd
          </button>
          <button type="button" onClick={() => set({ sizeMode: 'time' })} style={{ ...chip(sizeMode === 'time'), flex: 1 }}>
            ⏱ Ange önskad tid
          </button>
        </div>

        {sizeMode === 'time' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <label style={{ fontSize: '0.8rem', color: t.colors.textMuted }}>
              Båttyp
              <select
                value={boatClass}
                onChange={(e) => set({ boatClass: e.target.value })}
                style={{ display: 'block', width: '100%', marginTop: '0.2rem', padding: '0.45rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}`, fontSize: '0.95rem' }}
              >
                {Object.entries(BOAT_CLASSES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: '0.8rem', color: t.colors.textMuted }}>
              Önskad bantid (min)
              <input
                type="number" inputMode="numeric" min="5" max="240" step="5"
                value={targetMinutes}
                onChange={(e) => set({ targetMinutes: e.target.value === '' ? '' : Number(e.target.value) })}
                style={{ display: 'block', width: '100%', marginTop: '0.2rem', padding: '0.45rem', borderRadius: t.radius.sm, border: `1px solid ${t.colors.border}`, fontSize: '0.95rem' }}
              />
            </label>
          </div>
        ) : (
          <>
            <label style={{ display: 'block', fontSize: '0.8rem', color: t.colors.textMuted, marginBottom: '0.2rem' }}>
              Kryssbenets längd: <strong style={{ color: t.colors.text }}>{formatDistance(length)}</strong>
            </label>
            <input
              type="range" min="200" max="3700" step="50" value={Math.min(length, 3700)}
              onChange={(e) => set({ length: Number(e.target.value) })}
              style={{ width: '100%', accentColor: t.colors.primary }}
            />
          </>
        )}

        <div style={{
          marginTop: '0.8rem', padding: '0.6rem 0.8rem', borderRadius: t.radius.sm,
          background: t.colors.surfaceBlue, fontSize: '0.85rem', color: t.colors.text, lineHeight: 1.5,
        }}>
          Kryssben <strong>{formatDistance(length)}</strong> · total <strong>{formatDistance(total)}</strong>
          <br />
          ≈ <strong>{formatMinutes(estimate)}</strong> för {BOAT_CLASSES[boatClass]?.label} i {windSpeed} m/s
          {clamped && (
            <span style={{ display: 'block', color: t.colors.warning, fontWeight: 600 }}>
              Önskad tid kräver en bana utanför 100 m–5 nm, så längden är begränsad.
            </span>
          )}
        </div>
      </div>

      <div style={{ marginTop: '0.9rem' }}>
        {!anchor ? (
          <p style={{ fontSize: '0.85rem', color: t.colors.warning, margin: 0, fontWeight: 600 }}>
            👆 Zooma in och klicka på kartan där startlinjen ska ligga.
          </p>
        ) : (
          <>
            <p style={{ fontSize: '0.75rem', color: t.colors.textMuted, margin: '0 0 0.5rem' }}>
              Streckad bana på kartan = förhandsvisning. Klicka på kartan för att flytta starten, vrid vinden för att vrida banan.
              {existingCount > 0 && ` Ersätter de ${existingCount} bojar som ligger ute nu.`}
            </p>
            <button
              type="button" onClick={onApply} disabled={applying}
              style={{
                width: '100%', padding: '0.75rem', borderRadius: t.radius.sm, border: 'none',
                background: t.colors.primary, color: '#fff', fontWeight: 700, fontSize: '0.95rem',
                cursor: applying ? 'default' : 'pointer', opacity: applying ? 0.7 : 1,
              }}
            >
              {applying ? 'Lägger ut…' : '⚓ Lägg ut bojarna'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
