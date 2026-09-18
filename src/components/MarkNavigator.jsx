import { useState, useEffect, useRef } from 'react'
import { loadLeaflet, OSM_TILE_URL, OSM_ATTRIBUTION } from '../lib/leaflet'
import { calcBearing, calcDistanceMeters } from '../lib/geo'

// Portad rakt av från Jaktkolls PassNavigator.jsx (samma GPS/kompass-
// sensorhantering, samma matematik) — bara "pass" → "boj/märke" och
// passNumber/memberName bytt mot mark.name/mark.kind. Se PassNavigator.jsx
// för bakgrunden till varje enskild fix (lutningskompensering, cirkulärt
// lågpassfilter, wrap-around-spinnbuggen, etc.) — den historiken ligger
// kvar där, inte upprepad här.

function zoomForDistance(d) {
  if (d == null) return 15
  if (d > 15000) return 11
  if (d > 6000) return 13
  if (d > 2000) return 14
  if (d > 800) return 15
  if (d > 300) return 16
  if (d > 100) return 17
  if (d > 30) return 18
  return 19
}

const isIOS = () =>
  typeof DeviceOrientationEvent !== 'undefined' &&
  typeof DeviceOrientationEvent.requestPermission === 'function'

function tiltCompensatedHeading(alphaDeg, betaDeg, gammaDeg) {
  const toRad = (d) => (d * Math.PI) / 180
  const a = toRad(alphaDeg)
  const b = toRad(betaDeg)
  const g = toRad(gammaDeg)
  const cA = Math.cos(a), sA = Math.sin(a)
  const cB = Math.cos(b), sB = Math.sin(b)
  const cG = Math.cos(g), sG = Math.sin(g)
  const rA = -cA * sG - sA * sB * cG
  const rB = -sA * sG + cA * sB * cG
  let heading = Math.atan2(rA, rB)
  if (heading < 0) heading += 2 * Math.PI
  return (heading * 180) / Math.PI
}

function smoothAngle(prevDeg, nextDeg, alpha) {
  if (prevDeg == null) return nextDeg
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => ((r * 180) / Math.PI + 360) % 360
  const x = Math.cos(toRad(prevDeg)) * (1 - alpha) + Math.cos(toRad(nextDeg)) * alpha
  const y = Math.sin(toRad(prevDeg)) * (1 - alpha) + Math.sin(toRad(nextDeg)) * alpha
  return toDeg(Math.atan2(y, x))
}

function shortestDelta(fromDeg, toDeg) {
  const from = ((fromDeg % 360) + 360) % 360
  return ((toDeg - from + 540) % 360) - 180
}

const HEADING_SMOOTHING = 0.4
const BEARING_SMOOTHING = 0.3
const TIMEOUT_MS = 12 * 60 * 1000
const ON_TARGET_THRESHOLD = 20

export default function MarkNavigator({ marks, initialMarkIndex = 0, onClose }) {
  const [selectedIdx, setSelectedIdx] = useState(initialMarkIndex)
  const [userPos, setUserPos] = useState(null)
  const [heading, setHeading] = useState(null)
  const [smoothedBearing, setSmoothedBearing] = useState(null)
  const [permError, setPermError] = useState(null)
  const [iosGranted, setIosGranted] = useState(false)
  const [onboardingStep, setOnboardingStep] = useState(0)

  const [showWarning, setShowWarning] = useState(false)
  const [warningCountdown, setWarningCountdown] = useState(60)

  const watchRef = useRef(null)
  const orientationRef = useRef(null)
  const timeoutRef = useRef(null)
  const countdownRef = useRef(null)
  const hasCompassRef = useRef(false)
  const needleRotRef = useRef(0)
  const corridorRotRef = useRef(0)
  const [needleRotation, setNeedleRotation] = useState(0)
  const [corridorRotation, setCorridorRotation] = useState(0)

  const mapContainerElRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const manualZoomRef = useRef(false)
  const [mapReady, setMapReady] = useState(false)

  const mark = marks[selectedIdx]
  const hasCoords = mark?.lat != null && mark?.lon != null

  const resetTimer = () => {
    clearTimeout(timeoutRef.current)
    clearInterval(countdownRef.current)
    setShowWarning(false)
    setWarningCountdown(60)
    timeoutRef.current = setTimeout(() => {
      setShowWarning(true)
      setWarningCountdown(60)
      let remaining = 60
      countdownRef.current = setInterval(() => {
        remaining -= 1
        setWarningCountdown(remaining)
        if (remaining <= 0) {
          clearInterval(countdownRef.current)
          stopNavigator()
        }
      }, 1000)
    }, TIMEOUT_MS)
  }

  const stopNavigator = () => {
    clearTimeout(timeoutRef.current)
    clearInterval(countdownRef.current)
    if (watchRef.current) navigator.geolocation.clearWatch(watchRef.current)
    if (orientationRef.current) window.removeEventListener('deviceorientation', orientationRef.current, true)
    onClose()
  }

  const continueNavigating = () => {
    clearInterval(countdownRef.current)
    setShowWarning(false)
    resetTimer()
  }

  useEffect(() => {
    if (!navigator.geolocation) { setPermError('GPS stöds inte av denna webbläsare.'); return }
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lon: pos.coords.longitude })
        if (!hasCompassRef.current && pos.coords.heading != null && !isNaN(pos.coords.heading))
          setHeading((prev) => smoothAngle(prev, pos.coords.heading, HEADING_SMOOTHING))
      },
      (err) => setPermError('GPS-fel: ' + err.message),
      { enableHighAccuracy: true, maximumAge: 1000 }
    )
    return () => { if (watchRef.current) navigator.geolocation.clearWatch(watchRef.current) }
  }, [])

  useEffect(() => {
    if (isIOS()) return
    const handler = (e) => {
      const h = (e.alpha != null && e.beta != null && e.gamma != null)
        ? tiltCompensatedHeading(e.alpha, e.beta, e.gamma)
        : null
      if (h != null) {
        hasCompassRef.current = true
        setHeading((prev) => smoothAngle(prev, h, HEADING_SMOOTHING))
      }
    }
    orientationRef.current = handler
    window.addEventListener('deviceorientation', handler, true)
    return () => window.removeEventListener('deviceorientation', handler, true)
  }, [])

  useEffect(() => {
    resetTimer()
    return () => {
      clearTimeout(timeoutRef.current)
      clearInterval(countdownRef.current)
    }
  }, [])

  const handleIOSActivate = () => {
    DeviceOrientationEvent.requestPermission().then((status) => {
      if (status === 'granted') {
        setIosGranted(true)
        const handler = (e) => {
          const h = e.webkitCompassHeading ?? (
            (e.alpha != null && e.beta != null && e.gamma != null)
              ? tiltCompensatedHeading(e.alpha, e.beta, e.gamma)
              : null
          )
          if (h != null) {
            hasCompassRef.current = true
            setHeading((prev) => smoothAngle(prev, h, HEADING_SMOOTHING))
          }
        }
        orientationRef.current = handler
        window.addEventListener('deviceorientation', handler, true)
      } else {
        setPermError('Kompasstillstånd nekades. Kontrollera Inställningar > Safari > Rörelse och orientering.')
      }
    }).catch(() => {
      setPermError('Kunde inte begära kompasstillstånd.')
    })
  }

  useEffect(() => {
    return () => {
      if (orientationRef.current) window.removeEventListener('deviceorientation', orientationRef.current, true)
    }
  }, [])

  const bearing = (hasCoords && userPos) ? calcBearing(userPos.lat, userPos.lon, mark.lat, mark.lon) : null
  const distance = (hasCoords && userPos) ? calcDistanceMeters(userPos.lat, userPos.lon, mark.lat, mark.lon) : null

  useEffect(() => {
    if (bearing == null) return
    setSmoothedBearing((prev) => smoothAngle(prev, bearing, BEARING_SMOOTHING))
  }, [bearing])

  const diff = (smoothedBearing != null && heading != null) ? ((smoothedBearing - heading + 360) % 360) : null
  const onTarget = diff != null && (diff < ON_TARGET_THRESHOLD || diff > 360 - ON_TARGET_THRESHOLD)
  const statusColor = onTarget ? '#2a8a2a' : '#cc4400'
  const needsIOSButton = isIOS() && !iosGranted
  const pinLabel = String(mark?.name ?? '').slice(0, 4)

  useEffect(() => {
    if (heading == null) return
    const target = ((-heading % 360) + 360) % 360
    const delta = shortestDelta(needleRotRef.current, target)
    needleRotRef.current += delta
    setNeedleRotation(needleRotRef.current)
  }, [heading])

  useEffect(() => {
    if (smoothedBearing == null) return
    const target = ((-smoothedBearing % 360) + 360) % 360
    const delta = shortestDelta(corridorRotRef.current, target)
    corridorRotRef.current += delta
    setCorridorRotation(corridorRotRef.current)
  }, [smoothedBearing])

  const showCompassFace = !permError && hasCoords && !needsIOSButton

  useEffect(() => {
    if (!showCompassFace || !mapContainerElRef.current || mapRef.current) return
    let cancelled = false
    loadLeaflet().then(() => {
      if (cancelled || !mapContainerElRef.current || mapRef.current) return
      const L = window.L
      const startCenter = userPos ? [userPos.lat, userPos.lon] : [mark.lat, mark.lon]
      const map = L.map(mapContainerElRef.current, {
        zoomControl: false, attributionControl: false,
        dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
        touchZoom: false, boxZoom: false, keyboard: false, tap: false,
      }).setView(startCenter, zoomForDistance(distance))
      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map)
      const icon = L.divIcon({
        className: '',
        html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#1B4368;border:2.5px solid #C9972E;box-shadow:0 2px 6px rgba(0,0,0,0.5);"></div>',
        iconSize: [22, 22], iconAnchor: [11, 22],
      })
      markerRef.current = L.marker([mark.lat, mark.lon], { icon }).addTo(map)
      mapRef.current = map
      setTimeout(() => map.invalidateSize(), 100)
      setMapReady(true)
    })
    return () => { cancelled = true }
  }, [showCompassFace])

  useEffect(() => {
    if (!mapRef.current || !userPos) return
    const zoom = manualZoomRef.current ? mapRef.current.getZoom() : zoomForDistance(distance)
    mapRef.current.setView([userPos.lat, userPos.lon], zoom, { animate: true, duration: 0.4 })
  }, [userPos, distance])

  const ZOOM_STEP = 2
  function handleZoomIn() {
    if (!mapRef.current) return
    manualZoomRef.current = true
    mapRef.current.zoomIn(ZOOM_STEP)
  }
  function handleZoomOut() {
    if (!mapRef.current) return
    manualZoomRef.current = true
    mapRef.current.zoomOut(ZOOM_STEP)
  }

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !hasCoords) return
    markerRef.current.setLatLng([mark.lat, mark.lon])
  }, [mark?.lat, mark?.lon, hasCoords])

  useEffect(() => {
    return () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null } }
  }, [])

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: '#0F2C48', zIndex: 20000, fontFamily: 'Arial',
    }}>
      {showWarning && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000, padding: '24px',
        }}>
          <div style={{
            backgroundColor: '#0F2C48', borderRadius: '16px',
            padding: '28px 24px', maxWidth: '320px', width: '100%',
            textAlign: 'center', border: '2px solid #C9972E',
          }}>
            <div style={{ fontSize: '2.5em', marginBottom: '12px' }}>🧭</div>
            <h3 style={{ color: '#E4C77A', margin: '0 0 10px', fontSize: '1.1em' }}>Navigerar du fortfarande?</h3>
            <p style={{ color: '#ccc', fontSize: '0.9em', lineHeight: 1.5, margin: '0 0 16px' }}>
              Kompassen stängs av automatiskt för att spara batteri om du inte svarar.
            </p>
            <div style={{ fontSize: '2.2em', fontWeight: 'bold', color: warningCountdown <= 10 ? '#ff6b6b' : '#E4C77A', marginBottom: '20px', fontFamily: 'monospace' }}>
              {warningCountdown}s
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={continueNavigating} style={{ flex: 1, padding: '14px', backgroundColor: '#C9972E', color: '#0F2C48', border: 'none', borderRadius: '10px', fontWeight: 'bold', fontSize: '1em', cursor: 'pointer' }}>
                ✅ Ja, fortsätt
              </button>
              <button onClick={stopNavigator} style={{ flex: 1, padding: '14px', backgroundColor: '#143355', color: '#ccc', border: '1px solid #4A6478', borderRadius: '10px', fontWeight: 'bold', fontSize: '1em', cursor: 'pointer' }}>
                Stäng av
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
        {permError ? (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', fontSize: '15px', color: '#ff6b6b', lineHeight: 1.5 }}>
            {permError}
          </div>
        ) : !hasCoords ? (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', fontSize: '15px', color: '#aaa' }}>
            Bojen saknar koordinater.
          </div>
        ) : needsIOSButton ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', padding: '24px' }}>
            <div style={{ fontSize: '48px' }}>🧭</div>
            <div style={{ color: '#ccc', fontSize: '15px', textAlign: 'center', maxWidth: '260px', lineHeight: 1.5 }}>
              Kompassen behöver tillgång till enhetens rörelse och orientering.
            </div>
            <button onClick={handleIOSActivate} style={{ padding: '14px 32px', backgroundColor: '#C9972E', color: '#0F2C48', border: 'none', borderRadius: '12px', fontSize: '16px', cursor: 'pointer', fontWeight: 'bold' }}>
              Aktivera kompass
            </button>
          </div>
        ) : (
          <>
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            width: 'max(200vw, 200vh)', height: 'max(200vw, 200vh)',
            transform: `translate(-50%, -50%) rotate(${needleRotation}deg)`,
            transition: 'none',
          }}>
            <div ref={mapContainerElRef} style={{ width: '100%', height: '100%' }} />
          </div>
          <svg viewBox="-50 -100 100 200" style={{ width: '100%', height: '100%', display: 'block', position: 'relative' }} preserveAspectRatio="xMidYMid slice">
            <defs>
              <pattern id="mnHatchRed" width="4" height="4" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="4" stroke="#cc4400" strokeWidth="1.5" />
              </pattern>
              <pattern id="mnHatchDark" width="4" height="4" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="4" stroke="#8a8a8a" strokeWidth="1.5" />
              </pattern>
            </defs>

            <g transform={`rotate(${corridorRotation})`}>
              <rect x="-8" y="-80" width="16" height="80" fill="url(#mnHatchRed)" />
              <rect x="-8" y="0" width="16" height="80" fill="url(#mnHatchDark)" />
            </g>

            <line x1="0" y1="98" x2="0" y2="-28" stroke={statusColor} strokeWidth="21" strokeLinecap="butt" />
            <polygon points="-25,-30 25,-30 0,-80" fill={statusColor} />
            <line x1="0" y1="98" x2="0" y2="-28" stroke="#3aa9ff" strokeWidth="16" strokeLinecap="butt" />
            <polygon points="-20,-29 20,-29 0,-76" fill="#3aa9ff" />

            <g style={{ transform: heading != null ? `rotate(${needleRotation}deg)` : 'none', transformOrigin: '0px 0px' }}>
              <line x1="0" y1="0" x2="0" y2="68" stroke={onTarget ? statusColor : '#ffffff'} strokeWidth="9" strokeLinecap="square" />
              <line x1="0" y1="0" x2="0" y2="-60" stroke={statusColor} strokeWidth="9" strokeLinecap="round" />
              <polygon points="-11,-60 11,-60 0,-80" fill={statusColor} />
            </g>

            <g transform={`rotate(${corridorRotation})`}>
              <line x1="-8" y1="-80" x2="-8" y2="80" stroke="#ffffff" strokeWidth="2.2" opacity="0.9" />
              <line x1="8" y1="-80" x2="8" y2="80" stroke="#ffffff" strokeWidth="2.2" opacity="0.9" />
            </g>

            <circle cx="0" cy="-49" r="11" fill="#0F2C48" stroke="#C9972E" strokeWidth="2" />
            <text x="0" y="-45" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold"
              fontSize={pinLabel.length > 3 ? 8 : pinLabel.length > 2 ? 9 : 10} fill="#C9972E">
              {pinLabel}
            </text>

            <circle cx="0" cy="0" r="4.5" fill="#143355" />
            <circle cx="0" cy="0" r="2.2" fill="#0F2C48" />
          </svg>
          </>
        )}
      </div>

      <div style={{
        position: 'absolute', top: '12px', left: '12px', right: '12px', zIndex: 4,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '9px 8px 9px 14px', borderRadius: '24px', fontWeight: 'bold', fontSize: '14.5px',
        backgroundColor: showCompassFace ? statusColor : '#143355', color: 'white',
        boxShadow: '0 4px 14px rgba(0,0,0,0.4)', transition: 'background-color 0.3s ease',
      }}>
        <span>
          {!showCompassFace ? 'Kompassnavigering' : onTarget ? 'Följ pilen mot bojen' : heading == null ? 'Hämtar riktning…' : 'Ta riktning mot bojen'}
        </span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {marks.length > 1 && (
            <select
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              style={{ fontSize: '11.5px', padding: '6px 10px', borderRadius: '20px', border: 'none', backgroundColor: '#4A8FBE', color: 'white', cursor: 'pointer', maxWidth: '110px' }}
            >
              {marks.map((m, i) => <option key={m.id} value={i}>🔀 {m.name}</option>)}
            </select>
          )}
          <button onClick={onClose} style={{ background: 'rgba(0,0,0,0.25)', border: 'none', borderRadius: '10px', width: '30px', height: '30px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', color: 'white', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
        </div>
      </div>

      <div style={{
        position: 'absolute', left: '12px', right: '12px', bottom: '12px', zIndex: 4,
        backgroundColor: '#C9972E', borderRadius: '16px', padding: '12px', textAlign: 'center',
        boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
      }}>
        <div style={{ fontWeight: 'bold', fontSize: '15px', color: '#0F2C48' }}>{mark?.name}</div>
        <div style={{ fontWeight: 'bold', fontSize: '15px', color: '#0F2C48', marginTop: '6px', fontFamily: 'monospace' }}>
          {distance != null ? distance + ' m' : userPos == null ? 'Hämtar GPS...' : 'Okänt avstånd'}
        </div>
      </div>

      {showCompassFace && mapReady && (
        <div style={{
          position: 'absolute', right: '12px', bottom: '92px', zIndex: 4,
          display: 'flex', flexDirection: 'column', gap: '2px',
          borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
        }}>
          <button onClick={handleZoomIn} aria-label="Zooma in" style={{ width: '42px', height: '42px', backgroundColor: 'rgba(15,44,72,0.85)', border: 'none', color: 'white', fontSize: '22px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
          <button onClick={handleZoomOut} aria-label="Zooma ut" style={{ width: '42px', height: '42px', backgroundColor: 'rgba(15,44,72,0.85)', border: 'none', color: 'white', fontSize: '22px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
        </div>
      )}

      {showCompassFace && onboardingStep === 0 && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 5, backgroundColor: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ backgroundColor: '#143355', border: '1px solid #4A6478', borderRadius: '14px', padding: '20px', textAlign: 'center', color: '#eee', maxWidth: '300px' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '1.2em', color: 'white' }}>Så funkar kompassen</h3>
            <p style={{ fontSize: '13px', lineHeight: 1.5, color: '#ccc', margin: '0 0 10px' }}>
              Håll telefonen plant framför dig, som en pekkompass. Den blå pilen visar riktningen till bojen — vrid dig tills pilen blir grön, då pekar du rätt.
            </p>
            <p style={{ fontSize: '11.5px', color: '#999', margin: '0 0 10px' }}>
              🔋 Stängs automatiskt av efter 12 min inaktivitet, för att spara batteri.
            </p>
            <button onClick={() => setOnboardingStep(1)} style={{ marginTop: '8px', padding: '10px 22px', borderRadius: '20px', border: 'none', backgroundColor: '#C9972E', color: '#0F2C48', fontWeight: 'bold', cursor: 'pointer' }}>
              Jag förstår
            </button>
          </div>
        </div>
      )}
      {showCompassFace && onboardingStep === 1 && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 5, backgroundColor: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ backgroundColor: '#143355', border: '1px solid #4A6478', borderRadius: '14px', padding: '20px', textAlign: 'center', color: '#eee', maxWidth: '300px' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '1.2em', color: 'white' }}>Kalibrera riktningen</h3>
            <p style={{ fontSize: '13px', lineHeight: 1.5, color: '#ccc', margin: '0 0 10px' }}>
              Gå 5 meter rakt fram innan du börjar — det hjälper telefonens sensor att hitta rätt riktning direkt.
            </p>
            <button onClick={() => setOnboardingStep(2)} style={{ marginTop: '8px', padding: '10px 22px', borderRadius: '20px', border: 'none', backgroundColor: '#C9972E', color: '#0F2C48', fontWeight: 'bold', cursor: 'pointer' }}>
              Sätt igång
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
