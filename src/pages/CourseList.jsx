import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { theme as t } from '../theme'

export default function CourseList({ clubId, onBack, onOpenCourse }) {
  const [club, setClub] = useState(null)
  const [courses, setCourses] = useState(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)

  async function load() {
    const { data: clubData } = await supabase.from('regattakoll_clubs').select('id, name').eq('id', clubId).single()
    setClub(clubData)
    const { data, error } = await supabase
      .from('regattakoll_courses')
      .select('id, name, mode, has_location')
      .eq('club_id', clubId)
      .order('created_at', { ascending: false })
    if (error) { setError(error.message); return }
    setCourses(data ?? [])
  }

  useEffect(() => { load() }, [clubId])

  async function handleCreate(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    setError(null)
    // Ny bana startar alltid i 'vatten' (Klart vatten), has_location=false —
    // krav 01: sjökort aktiveras automatiskt först när banan kopplas till en
    // verklig plats (görs i CourseEditor, inte här vid skapandet).
    const { data, error } = await supabase
      .from('regattakoll_courses')
      .insert({ club_id: clubId, name: newName.trim() })
      .select('id')
      .single()
    setCreating(false)
    if (error) { setError(error.message); return }
    setNewName('')
    await load()
    if (data) onOpenCourse(data.id)
  }

  return (
    <div style={{ minHeight: '100vh', background: t.colors.bg, padding: '1.5rem' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        <button onClick={onBack} style={{
          background: 'none', border: 'none', color: t.colors.textMuted,
          fontSize: '0.85rem', cursor: 'pointer', marginBottom: '0.8rem', padding: 0,
        }}>
          ← Byt klubb
        </button>
        <h1 style={{ color: t.colors.primary, fontSize: '1.5rem', marginBottom: '0.2rem' }}>
          ⛵ {club?.name ?? '…'}
        </h1>
        <p style={{ color: t.colors.textMuted, fontSize: '0.85rem', marginBottom: '1.2rem' }}>Kappseglingsbanor</p>

        {courses === null ? (
          <p style={{ color: t.colors.textMuted }}>Laddar…</p>
        ) : courses.length === 0 ? (
          <p style={{ color: t.colors.textMuted, marginBottom: '1.5rem' }}>Inga banor än — skapa den första nedan.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.5rem' }}>
            {courses.map((c) => (
              <button
                key={c.id}
                onClick={() => onOpenCourse(c.id)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '0.9rem 1.1rem', borderRadius: t.radius.md,
                  border: `1px solid ${t.colors.border}`, background: t.colors.surface,
                  cursor: 'pointer', textAlign: 'left', fontSize: '1rem', color: t.colors.text,
                }}
              >
                <span style={{ fontWeight: 600 }}>{c.name}</span>
                <span style={{ fontSize: '0.75rem', color: t.colors.textMuted }}>
                  {c.mode === 'sjokort' ? '🗺️ Sjökort' : '💧 Klart vatten'}
                </span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleCreate} style={{
          display: 'flex', gap: '0.5rem', padding: '1rem', background: t.colors.surface,
          borderRadius: t.radius.md, border: `1px solid ${t.colors.border}`,
        }}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ny bana, t.ex. Onsdagssegling bana A"
            style={{
              flex: 1, padding: '0.6rem 0.8rem', borderRadius: t.radius.sm,
              border: `1px solid ${t.colors.border}`, fontSize: '0.95rem',
            }}
          />
          <button
            type="submit"
            disabled={creating}
            style={{
              padding: '0.6rem 1rem', borderRadius: t.radius.sm, border: 'none',
              background: t.colors.primary, color: t.colors.textOnPrimary,
              fontWeight: 700, cursor: creating ? 'default' : 'pointer', opacity: creating ? 0.7 : 1,
            }}
          >
            {creating ? 'Skapar…' : 'Skapa'}
          </button>
        </form>
        {error && <p style={{ color: t.colors.danger, fontSize: '0.85rem', marginTop: '0.8rem' }}>{error}</p>}
      </div>
    </div>
  )
}
