// Exempelbild på den kommande beräkningen av seglingstid utifrån banlängd och
// vindstyrka. ALLA siffror här är påhittade (statiska) — det finns ingen
// beräkning ännu. Märkt "Kommer snart · exempel" så ingen tror att det är
// riktiga värden.

const CLASSES = [
  { name: 'Laser', min: 41 },
  { name: 'H-båt', min: 44 },
  { name: 'Express', min: 47 },
  { name: 'Optimist', min: 58 },
]

// Tid (min) mot vindstyrka (m/s) för exempelkurvan.
const CURVE = [[2, 96], [3, 78], [4, 66], [5, 58], [6, 52], [7, 48], [8, 46], [9, 45], [10, 45], [12, 47]]

function Curve() {
  const W = 260, H = 110, pad = 22
  const x = (ms) => pad + ((ms - 2) / 10) * (W - pad * 1.5)
  const y = (min) => 8 + ((100 - min) / 60) * (H - pad - 8)
  const d = CURVE.map(([ms, min], i) => `${i ? 'L' : 'M'}${x(ms).toFixed(1)} ${y(min).toFixed(1)}`).join(' ')
  const area = `${d} L${x(12)} ${H - pad} L${x(2)} ${H - pad} Z`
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
      <path d={area} fill="url(#calc-fill)" />
      <path d={d} fill="none" stroke="#E4C77A" strokeWidth="2.5" strokeLinejoin="round" />
      <line x1={x(6)} x2={x(6)} y1="6" y2={H - pad} stroke="#fff" strokeDasharray="3 3" strokeOpacity="0.6" />
      <circle cx={x(6)} cy={y(52)} r="5" fill="#fff" stroke="#C9972E" strokeWidth="2.5" />
    </svg>
  )
}

export default function CalcPreview() {
  const max = Math.max(...CLASSES.map((c) => c.min))
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', borderRadius: '16px', padding: '1.1rem 1.1rem 1rem',
      marginBottom: '1.2rem', color: '#fff',
      background: 'linear-gradient(150deg, #1B4368 0%, #0F2C48 70%)',
      boxShadow: '0 8px 24px rgba(15,44,72,0.35)',
    }}>
      {/* Vågdekor */}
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
          Kommer snart · exempel
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1rem' }}>
        {[
          { label: 'Banlängd', value: '2,4 nm', sub: 'Triangelbana, 5 ben' },
          { label: 'Vindstyrka', value: '6 m/s', sub: 'Från SV 225°' },
        ].map((s) => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
            <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{s.label}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#E4C77A', fontFamily: 'monospace' }}>{s.value}</div>
            <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
        {CLASSES.map((c) => (
          <div key={c.name} style={{ display: 'grid', gridTemplateColumns: '68px 1fr 52px', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
            <span style={{ opacity: 0.85 }}>{c.name}</span>
            <div style={{ height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${(c.min / max) * 100}%`, height: '100%', borderRadius: '4px', background: 'linear-gradient(90deg, #4A8FBE, #E4C77A)' }} />
            </div>
            <span style={{ fontFamily: 'monospace', fontWeight: 700, textAlign: 'right' }}>{c.min} min</span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: '0.7rem', opacity: 0.7, marginBottom: '0.2rem' }}>Seglingstid mot vindstyrka</div>
      <Curve />
    </div>
  )
}
