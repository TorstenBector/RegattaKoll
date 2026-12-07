import CalcPreview from '../components/CalcPreview'

// Publik startsida för utloggade besökare (t.ex. via QR-koden). "Kom igång"
// och "Logga in" visar den vanliga inloggningen — se App.jsx.

const NAVY = '#1B4368'
const NAVY_DARK = '#0F2C48'
const BRASS = '#C9972E'
const BRASS_SOFT = '#E4C77A'
const SAND = '#F0E8D2'

const CSS = `
.rk-landing { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #12283D; background: #fff; }
.rk-landing * { box-sizing: border-box; }
.rk-wrap { max-width: 1040px; margin: 0 auto; padding: 0 20px; }
.rk-nav { position: sticky; top: 0; z-index: 20; background: ${NAVY_DARK}; box-shadow: 0 2px 10px rgba(0,0,0,.25); }
.rk-nav .rk-wrap { display: flex; align-items: center; justify-content: space-between; height: 56px; }
.rk-logo { color: ${BRASS_SOFT}; font-weight: 800; font-size: 1.2rem; letter-spacing: .01em; }
.rk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border-radius: 999px; font-weight: 700; cursor: pointer; text-decoration: none; transition: transform .15s, background .15s; font-size: 1rem; }
.rk-btn:hover { transform: translateY(-1px); }
.rk-btn-primary { background: ${BRASS}; color: ${NAVY_DARK}; border: none; padding: 14px 28px; box-shadow: 0 6px 18px rgba(201,151,46,.35); }
.rk-btn-ghost { background: transparent; color: #fff; border: 2px solid rgba(255,255,255,.35); padding: 12px 26px; }
.rk-btn-small { background: transparent; color: ${BRASS_SOFT}; border: 1px solid rgba(228,199,122,.5); padding: 6px 16px; font-size: .85rem; font-weight: 600; }
.rk-hero { background: linear-gradient(165deg, ${NAVY} 0%, ${NAVY_DARK} 100%); color: #fff; padding: 56px 0 64px; overflow: hidden; }
.rk-hero-grid { display: grid; grid-template-columns: 1.05fr .95fr; gap: 40px; align-items: center; }
.rk-kicker { color: ${BRASS_SOFT}; font-size: .75rem; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; margin: 0 0 14px; }
.rk-hero h1 { font-size: clamp(2.1rem, 5vw, 3.4rem); line-height: 1.1; margin: 0 0 18px; font-weight: 800; }
.rk-hero h1 span { color: ${BRASS_SOFT}; }
.rk-hero p.rk-lead { font-size: 1.1rem; line-height: 1.6; color: rgba(255,255,255,.85); margin: 0 0 28px; max-width: 520px; }
.rk-cta { display: flex; gap: 12px; flex-wrap: wrap; }
.rk-hero-art { width: 100%; max-width: 460px; justify-self: center; filter: drop-shadow(0 20px 40px rgba(0,0,0,.35)); }
.rk-section { padding: 64px 0; }
.rk-section h2 { text-align: center; color: ${NAVY}; font-size: clamp(1.6rem, 3.6vw, 2.3rem); margin: 0 0 12px; font-weight: 800; }
.rk-section .rk-sub { text-align: center; color: #4A6478; max-width: 620px; margin: 0 auto 36px; line-height: 1.6; }
.rk-label { text-align: center; color: ${BRASS}; font-size: .75rem; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; margin: 0 0 10px; }
.rk-features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
.rk-card { background: #fff; border: 1px solid #D3DFE8; border-radius: 16px; padding: 22px; }
.rk-card .rk-ico { width: 46px; height: 46px; border-radius: 50%; background: #E2EEF6; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; margin-bottom: 14px; }
.rk-card h3 { margin: 0 0 6px; font-size: 1.05rem; color: ${NAVY_DARK}; }
.rk-card p { margin: 0; color: #4A6478; font-size: .92rem; line-height: 1.55; }
.rk-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; counter-reset: s; }
.rk-step { position: relative; padding: 22px 22px 22px 70px; background: #fff; border-radius: 16px; border: 1px solid #C3B58E; }
.rk-step::before { counter-increment: s; content: counter(s); position: absolute; left: 20px; top: 20px; width: 34px; height: 34px; border-radius: 50%; background: ${NAVY}; color: ${BRASS_SOFT}; display: flex; align-items: center; justify-content: center; font-weight: 800; }
.rk-step h3 { margin: 0 0 4px; font-size: 1rem; color: ${NAVY_DARK}; }
.rk-step p { margin: 0; color: #4A6478; font-size: .9rem; line-height: 1.5; }
.rk-calc { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: center; }
.rk-calc ul { padding: 0; margin: 0; list-style: none; display: grid; gap: 10px; }
.rk-calc li { display: flex; gap: 10px; color: #12283D; line-height: 1.5; }
.rk-calc li::before { content: '⚓'; color: ${BRASS}; }
.rk-final { background: ${NAVY_DARK}; color: #fff; text-align: center; padding: 64px 0; }
.rk-final h2 { color: #fff; }
.rk-footer { background: #0A1F33; color: rgba(255,255,255,.65); text-align: center; padding: 26px 20px; font-size: .85rem; }
.rk-footer a { color: ${BRASS_SOFT}; text-decoration: none; font-weight: 600; }
@media (max-width: 820px) {
  .rk-hero { padding: 36px 0 44px; }
  .rk-hero-grid, .rk-calc { grid-template-columns: 1fr; gap: 28px; }
  .rk-hero-copy { text-align: center; }
  .rk-hero p.rk-lead { margin-left: auto; margin-right: auto; }
  .rk-cta { flex-direction: column; }
  .rk-cta .rk-btn { width: 100%; }
  .rk-features, .rk-steps { grid-template-columns: 1fr; }
  .rk-section { padding: 48px 0; }
  .rk-hero-art { max-width: 340px; }
}
.rk-shots { display: flex; gap: 28px; justify-content: center; }
.rk-shot { flex: 0 0 auto; width: 250px; margin: 0; text-align: center; }
.rk-phone { background: #0A1F33; border-radius: 34px; padding: 10px; box-shadow: 0 18px 40px rgba(10,31,51,.28); position: relative; }
.rk-phone::before { content: ''; position: absolute; top: 16px; left: 50%; transform: translateX(-50%); width: 64px; height: 6px; border-radius: 3px; background: #1F3A55; z-index: 1; }
.rk-phone img { display: block; width: 100%; aspect-ratio: 390 / 820; object-fit: cover; object-position: top; border-radius: 26px; background: #EEF3F7; }
.rk-shot figcaption { margin-top: 14px; }
.rk-shot figcaption strong { display: block; color: ${NAVY_DARK}; font-size: 1rem; margin-bottom: 4px; }
.rk-shot figcaption span { color: #4A6478; font-size: .88rem; line-height: 1.45; }
.rk-swipe-hint { display: none; text-align: center; color: #7A8FA0; font-size: .82rem; margin-top: 6px; }
@media (max-width: 820px) {
  .rk-shots { justify-content: flex-start; overflow-x: auto; scroll-snap-type: x mandatory; padding: 4px 20px 24px; margin: 0 -20px; scrollbar-width: none; }
  .rk-shots::-webkit-scrollbar { display: none; }
  .rk-shot { width: 74vw; max-width: 280px; scroll-snap-align: center; }
  .rk-swipe-hint { display: block; }
}
`

const SHOTS = [
  { img: '/img/app-karta.webp', title: 'Banan på kartan', text: 'Märken, ben och vindriktning direkt på sjökortet, med beräknad seglingstid per båttyp.', alt: 'RegattaKoll i mobilen: triangelbana utlagd på Sävelången med färgkodade ben' },
  { img: '/img/app-banvaljare.webp', title: 'Banväljaren', text: 'Välj bantyp, vrid efter vinden och ange önskad bantid – längden räknas fram.', alt: 'Banväljaren med vindros, vindstyrka och önskad bantid 50 minuter för Optimist' },
  { img: '/img/app-seglingstid.webp', title: 'Seglingstid & bojar', text: 'Tid per båtklass, kurva mot vindstyrka och bäring och distans för varje ben.', alt: 'Beräknad seglingstid per båtklass och lista över bojar med kurs och distans' },
]

// Illustration: triangelbana på vatten med vindpil, märken och båtar.
function CourseArt() {
  const m1 = [210, 70], m2 = [90, 200], m3 = [230, 330], start = [250, 300]
  const leg = (a, b, color) => (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth="4" strokeDasharray="10 8" strokeLinecap="round" />
  )
  const mark = ([x, y], label, color) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r="17" fill={color} stroke={BRASS_SOFT} strokeWidth="3" />
      <text y="5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">{label}</text>
    </g>
  )
  const boat = (x, y, rot, sail) => (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M-7 10 Q0 16 7 10 L5 -12 Q0 -18 -5 -12 Z" fill="#fff" />
      <path d="M0 -10 L0 8 L-9 6 Z" fill={sail} opacity="0.95" />
    </g>
  )
  return (
    <svg className="rk-hero-art" viewBox="0 0 340 400" role="img" aria-label="Triangelbana på vattnet med vindpil, märken och seglande båtar">
      <defs>
        <radialGradient id="rk-water" cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#4A8FBE" />
          <stop offset="1" stopColor="#1B4368" />
        </radialGradient>
        <pattern id="rk-waves" width="40" height="18" patternUnits="userSpaceOnUse">
          <path d="M0 9 Q10 3 20 9 T40 9" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="340" height="400" rx="28" fill="url(#rk-water)" />
      <rect x="0" y="0" width="340" height="400" rx="28" fill="url(#rk-waves)" />
      <rect x="1.5" y="1.5" width="337" height="397" rx="27" fill="none" stroke="rgba(228,199,122,.5)" strokeWidth="3" />

      {leg(start, m1, '#E57368')}
      {leg(m1, m2, BRASS_SOFT)}
      {leg(m2, m3, BRASS_SOFT)}
      {leg(m3, m1, '#E57368')}

      {/* Startlinje */}
      <line x1="215" y1="300" x2="290" y2="300" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 4" />
      <circle cx="290" cy="300" r="6" fill={BRASS} stroke="#fff" strokeWidth="2" />
      {mark(m1, '1', NAVY_DARK)}
      {mark(m2, '2', NAVY_DARK)}
      {mark(m3, '3', NAVY_DARK)}
      {mark(start, 'S', '#2E8B57')}

      {boat(228, 190, 10, '#E57368')}
      {boat(150, 140, -60, BRASS_SOFT)}
      {boat(262, 240, 18, '#fff')}

      {/* Vindpil uppe till vänster */}
      <g transform="translate(58 70)">
        <circle r="38" fill="rgba(15,44,72,.55)" stroke="rgba(228,199,122,.6)" strokeWidth="1.5" />
        <g transform="rotate(350)">
          <line x1="0" y1="-26" x2="0" y2="14" stroke={BRASS_SOFT} strokeWidth="5" strokeLinecap="round" />
          <path d="M0 26 L-9 9 L9 9 Z" fill={BRASS_SOFT} />
        </g>
        <text y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">Vind 350° N</text>
      </g>

      {/* Info-chip */}
      <g transform="translate(170 372)">
        <rect x="-118" y="-16" width="236" height="30" rx="15" fill="rgba(15,44,72,.8)" />
        <text y="4" textAnchor="middle" fontSize="12" fill="#fff" fontFamily="Arial, sans-serif">Kryss · Slör · Slör · Kryss · Läns</text>
      </g>
    </svg>
  )
}

const FEATURES = [
  { ico: '🗺️', title: 'Karta & sjökort', text: 'Lägg banan på kartan, satellitbild eller sjökort med sjömärken och djupkurvor från OpenSeaMap.' },
  { ico: '🔺', title: 'Färdiga banmallar', text: 'Triangelbana, Kryss–Läns och Kryss–Slör–Kryss–Läns. Välj längd på kryssbenet, klicka var starten ska ligga och klart.' },
  { ico: '🧭', title: 'Vrid efter vinden', text: 'Ändra vindriktningen så vrids hela banan med. Kryss, slör och läns räknas ut och färgmarkeras per ben.' },
  { ico: '📐', title: 'Kurs & distans per ben', text: 'Varje ben får kompasskurs och längd, och du ser total banlängd direkt.' },
  { ico: '⚓', title: 'Hitta till nästa boj', text: 'Kompass och GPS i telefonen visar riktning och avstånd till nästa märke, perfekt för funktionärerna i följebåten.' },
  { ico: '👥', title: 'Klubbar & flera banor', text: 'Samla klubbens alla banor på ett ställe: onsdagsseglingen, klubbmästerskapet och Luciaseglingen.' },
]

export default function Landing({ onStart }) {
  return (
    <div className="rk-landing">
      <style>{CSS}</style>

      <nav className="rk-nav">
        <div className="rk-wrap">
          <span className="rk-logo">⛵ RegattaKoll</span>
          <button type="button" className="rk-btn rk-btn-small" onClick={onStart}>Logga in</button>
        </div>
      </nav>

      <header className="rk-hero">
        <div className="rk-wrap rk-hero-grid">
          <div className="rk-hero-copy">
            <p className="rk-kicker">Kappseglingsbanor för din klubb</p>
            <h1>Lägg banan <span>efter vinden</span> på en minut</h1>
            <p className="rk-lead">
              Välj bantyp, vrid den efter vindriktningen och lägg ut bojarna på kartan. RegattaKoll räknar kurs och
              distans för varje ben och guidar följebåten till nästa märke.
            </p>
            <div className="rk-cta">
              <button type="button" className="rk-btn rk-btn-primary" onClick={onStart}>Kom igång →</button>
              <a href="#funktioner" className="rk-btn rk-btn-ghost">Se funktionerna</a>
            </div>
          </div>
          <CourseArt />
        </div>
      </header>

      <section id="funktioner" className="rk-section" style={{ background: '#F5F8FB', scrollMarginTop: '56px' }}>
        <div className="rk-wrap">
          <p className="rk-label">Funktioner</p>
          <h2>Allt för banläggningen</h2>
          <p className="rk-sub">Från första klicket på kartan till att märkena ligger ute. Byggt för mobilen, ute på sjön.</p>
          <div className="rk-features">
            {FEATURES.map((f) => (
              <div key={f.title} className="rk-card">
                <div className="rk-ico">{f.ico}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rk-section">
        <div className="rk-wrap">
          <p className="rk-label">I appen</p>
          <h2>Så ser det ut i mobilen</h2>
          <p className="rk-sub">Exempel från en bana på Sävelången – vind från VNV, 4 m/s och 50 minuter för Optimistjollarna.</p>
          <div className="rk-shots">
            {SHOTS.map((s) => (
              <figure key={s.img} className="rk-shot">
                <div className="rk-phone"><img src={s.img} alt={s.alt} loading="lazy" width="390" height="820" /></div>
                <figcaption><strong>{s.title}</strong><span>{s.text}</span></figcaption>
              </figure>
            ))}
          </div>
          <p className="rk-swipe-hint">← Svep för fler bilder →</p>
        </div>
      </section>

      <section className="rk-section" style={{ background: SAND }}>
        <div className="rk-wrap">
          <p className="rk-label">Så funkar det</p>
          <h2>Tre steg till en färdig bana</h2>
          <p className="rk-sub">Inga papperskartor eller gradskivor i följebåten.</p>
          <div className="rk-steps">
            <div className="rk-step"><h3>Välj bantyp</h3><p>Triangel, Kryss–Läns eller Kryss–Slör–Kryss–Läns. Ange längd, eller önskad bantid så räknas längden ut.</p></div>
            <div className="rk-step"><h3>Vrid efter vinden</h3><p>Dra i vindkompassen. Banan vrids live på kartan runt startlinjen.</p></div>
            <div className="rk-step"><h3>Lägg ut bojarna</h3><p>Spara banan och låt navigatorn visa vägen till varje märke.</p></div>
          </div>
        </div>
      </section>

      <section className="rk-section">
        <div className="rk-wrap rk-calc">
          <div>
            <p className="rk-label" style={{ textAlign: 'left' }}>Bantid</p>
            <h2 style={{ textAlign: 'left' }}>Bestäm hur lång tid seglingen ska ta</h2>
            <p style={{ color: '#4A6478', lineHeight: 1.6, margin: '0 0 18px' }}>
              Ange önskad bantid för en båttyp och dagens vindstyrka, så räknar RegattaKoll fram hur långt
              kryssbenet ska vara och var bojarna ska ligga. Eller tvärtom: se hur lång tid banan du lagt tar för
              varje klass.
            </p>
            <ul>
              <li>Önskad tid + båttyp + vind → banlängd och bojar på kartan</li>
              <li>Uppskattad tid per båtklass för banan som ligger ute</li>
              <li>Kryss, slör och läns räknas med olika fart</li>
            </ul>
          </div>
          <CalcPreview />
        </div>
      </section>

      <section className="rk-final">
        <div className="rk-wrap">
          <h2 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.3rem)', margin: '0 0 12px' }}>Redo för nästa kappsegling?</h2>
          <p style={{ color: 'rgba(255,255,255,.8)', margin: '0 auto 26px', maxWidth: 460, lineHeight: 1.6 }}>
            Logga in med en länk i mejlen, skapa din klubb och lägg den första banan.
          </p>
          <button type="button" className="rk-btn rk-btn-primary" onClick={onStart}>Kom igång →</button>
        </div>
      </section>

      <footer className="rk-footer">
        RegattaKoll är en del av <a href="https://kando.nu">KanDo-familjen</a>
      </footer>
    </div>
  )
}
