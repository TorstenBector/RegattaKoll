import { useState } from 'react'
import { AuthProvider, useAuth } from './lib/AuthContext'
import { supabase } from './lib/supabaseClient'
import Login from './pages/Login'
import Landing from './pages/Landing'
import ClubPicker from './pages/ClubPicker'
import CourseList from './pages/CourseList'
import CourseEditor from './pages/CourseEditor'
import { theme as t } from './theme'

function AuthedApp() {
  const [clubId, setClubId] = useState(null)
  const [courseId, setCourseId] = useState(null)

  if (courseId) return <CourseEditor courseId={courseId} onBack={() => setCourseId(null)} />
  if (clubId) return <CourseList clubId={clubId} onBack={() => setClubId(null)} onOpenCourse={setCourseId} />
  return <ClubPicker onSelectClub={setClubId} />
}

function Shell() {
  const { session, loading } = useAuth()
  // Utloggade ser först den publika startsidan; ?login går direkt till
  // inloggningen.
  const [showLogin, setShowLogin] = useState(() => new URLSearchParams(window.location.search).has('login'))

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.colors.bg }}>
        <span style={{ color: t.colors.textMuted }}>Laddar…</span>
      </div>
    )
  }

  if (!session) {
    return showLogin
      ? <Login onBack={() => setShowLogin(false)} />
      : <Landing onStart={() => { setShowLogin(true); window.scrollTo(0, 0) }} />
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0.5rem 1rem', background: t.colors.bg }}>
        <button
          onClick={() => supabase.auth.signOut()}
          style={{ background: 'none', border: 'none', color: t.colors.textMuted, fontSize: '0.75rem', cursor: 'pointer' }}
        >
          {session.user.email} · Logga ut
        </button>
      </div>
      <AuthedApp />
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}
