import { BOAT_CLASSES, courseMinutes, formatMinutes } from '../lib/raceTime'
import { templateLegs, compassName } from '../lib/courseTemplates'
import { formatDistance } from '../lib/geo'

// Uppskattad seglingstid per båttyp för banans ben vid given vindstyrka,
// enligt den förenklade fartmodellen i lib/raceTime.js. Utan ben (t.ex. på
// den publika startsidan) visas ett exempel: en triangelbana på ca 2,4 nm.

const EXAMPLE_LEGS = templateLegs('triangel', 820)

function Curve({ legs, classKey, windSpeed }) {
  const W = 260, H = 110, pad = 22
  const points = []
  for (let ms = 2; ms <= 12; ms += 0.5) points.push([ms, courseMinutes(legs, classKey, ms)])
  const times = points.map((p) => p[1])
  const lo = Math.min(...times), hi = Math.max(...times)
  const span = Math.max(hi - lo, 1)
  const x = (ms) => pad + ((ms - 2) / 10) * (W - pad * 1.5)
  const y = (min) => 8 + ((hi - min) / span) * (H - pad - 8)
  const d = points.map(([ms, min], i) => `${i ? 'L' : 'M'}${x(ms).toFixed(1)} ${y(min).toFixed(1)}`).join(' ')
  const area = `${d} L${x(12)} ${H - pad} L${x(2)} ${H - pad} Z`
  const cur = courseMinutes(legs, classKey, windSpeed)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', maxWidth: '380px' }} aria-hidden="true">
      <defs>
        <linearGradient id="calc-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E4C77A" stopOpacity="0.45" />
          <stop offset="1" stopColor="#E4C77A" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[2, 4, 6, 8, 10].map((ms) => (
        <g key={ms}>
          <line x1={x(ms)} x2={x(ms)} y1="6" y2={H - pad} stroke="rgba(255,255,255,0.08)" />
          <text x={x(ms)} y={H - 6} fill="rgba(255,255,255,0.55)" fontSize="9" textAnchor="middle">{ms}</text>
        </g>
      ))}
      <text x={W - 2} y={H - 6} fill="rgba(255,255,255,0.55)" fontSize="9" textAnchor="end">m/s</text>
      <text x="4" y="14" fill="rgba(255,255,255,0.55)" fontSize="9">{formatMinutes(hi)}</text>
      <text x="4" y={H - pad - 2} fill="rgba(255,255,255,0.55)" fontSize="9">{formatMinutes(lo)}</text>
      <path d={area} fill="url(#calc-fill)" />
      <path d={d} fill="none" stroke="#E4C77A" strokeWidth="2.5" strokeLinejoin="round" />
      <line x1={x(windSpeed)} x2={x(windSpeed)} y1="6" y2={H - pad} stroke="#fff" strokeDasharray="3 3" strokeOpacity="0.6" />
      <circle cx={x(windSpeed)} cy={y(cur)} r="5" fill="#fff" stroke="#C9972E" strokeWidth="2.5" />
    </svg>
  )
}

export default function CalcPreview({ legs, windSpeed = 6, onWindSpeedChange, windDir = 225, highlight = 'laser', courseLabel }) {
  const example = !legs || !legs.some((l) => l.distance > 0)
  const useLegs = example ? EXAMPLE_LEGS : legs
  const total = useLegs.reduce((s, l) => s + l.distance, 0)
  const legCount = useLegs.filter((l) => l.distance > 0).length
  const rows = Object.entries(BOAT_CLASSES)
    .map(([key, c]) => ({ key, label: c.label, min: courseMinutes(useLegs, key, windSpeed) }))
    .sort((a, b) => a.min - b.min)
  const max = Math.max(...rows.map((r) => r.min))
  const btn = {
    width: '26px', height: '26px', borderRadius: '50%', border: '1px solid rgba(228,199,122,0.6)',
    background: 'transparent', color: '#E4C77A', fontWeight: 800, cursor: 'pointer', lineHeight: 1, padding: 0,
  }

  return (
    <div style={{
      position: 'relative', overflow: 'hidden', borderRadius: '16px', padding: '1.1rem 1.1rem 1rem',
      marginBottom: '1.2rem', color: '#fff',
      background: 'linear-gradient(150deg, #1B4368 0%, #0F2C48 70%)',
      boxShadow: '0 8px 24px rgba(15,44,72,0.35)',
    }}>
      <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: '34px', opacity: 0.12 }}>
        <path d="M0 20 Q25 5 50 20 T100 20 T150 20 T200 20 T250 20 T300 20 T350 20 T400 20 V40 H0 Z" fill="#fff" />
      </svg>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
        <strong style={{ fontSize: '1.05rem' }}>⏱ Beräknad seglingstid</strong>
        <span style={{
          fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
          background: '#E4C77A', color: '#0F2C48', padding: '0.25rem 0.55rem', borderRadius: '999px', whiteSpace: 'nowrap',
        }}>
          {example ? 'Exempel' : 'Uppskattning'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1rem' }}>
        <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
          <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>Banlängd</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#E4C77A', fontFamily: 'monospace' }}>{formatDistance(total)}</div>
          <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{example ? 'Triangelbana' : (courseLabel ?? 'Banan')}, {legCount} ben</div>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
          <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>Vindstyrka</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            {onWindSpeedChange && (
              <button type="button" style={btn} aria-label="Minska vindstyrkan" onClick={() => onWindSpeedChange(Math.max(2, windSpeed - 1))}>−</button>
            )}
            <span style={{ fontSize: '1.35rem', fontWeight: 800, color: '#E4C77A', fontFamily: 'monospace' }}>{windSpeed} m/s</span>
            {onWindSpeedChange && (
              <button type="button" style={btn} aria-label="Öka vindstyrkan" onClick={() => onWindSpeedChange(Math.min(12, windSpeed + 1))}>+</button>
            )}
          </div>
          <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>Från {compassName(windDir)} {String(windDir).padStart(3, '0')}°</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
        {rows.map((r) => (
          <div key={r.key} style={{ display: 'grid', gridTemplateColumns: '78px 1fr 64px', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
            <span style={{ opacity: r.key === highlight ? 1 : 0.85, fontWeight: r.key === highlight ? 700 : 400 }}>{r.label}</span>
            <div style={{ height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${(r.min / max) * 100}%`, height: '100%', borderRadius: '4px', background: 'linear-gradient(90deg, #4A8FBE, #E4C77A)' }} />
            </div>
            <span style={{ fontFamily: 'monospace', fontWeight: 700, textAlign: 'right' }}>{formatMinutes(r.min)}</span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: '0.7rem', opacity: 0.7, marginBottom: '0.2rem' }}>
        Seglingstid mot vindstyrka · {BOAT_CLASSES[highlight]?.label}
      </div>
      <Curve legs={useLegs} classKey={highlight} windSpeed={windSpeed} />
      <p style={{ fontSize: '0.65rem', opacity: 0.6, margin: '0.6rem 0 0', position: 'relative' }}>
        Grov fartmodell per båttyp (kryss, slör, läns) plus tid för rundningar. Justeras efter klubbens egna tider.
      </p>
    </div>
  )
}
