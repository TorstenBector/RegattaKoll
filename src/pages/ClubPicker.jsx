import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { theme as t } from '../theme'

export default function ClubPicker({ onSelectClub }) {
  const [clubs, setClubs] = useState(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)

  async function loadClubs() {
    // regattakoll_clubs_select policy visar bara klubbar du är medlem i
    // (via get_regatta_role) — inget extra user_id-filter behövs här.
    const { data, error } = await supabase
      .from('regattakoll_clubs')
      .select('id, name, regattakoll_members(role)')
      .order('created_at', { ascending: true })
    if (error) { setError(error.message); return }
    setClubs(data ?? [])
  }

  useEffect(() => { loadClubs() }, [])

  async function handleCreate(e) {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    setError(null)
    const { data: clubId, error } = await supabase.rpc('create_regatta_club', { p_name: newName.trim() })
    setCreating(false)
    if (error) { setError(error.message); return }
    setNewName('')
    await loadClubs()
    if (clubId) onSelectClub(clubId)
  }

  return (
    <div style={{ minHeight: '100vh', background: t.colors.bg, padding: '1.5rem' }}>
      <div style={{ maxWidth: '480px', margin: '0 auto' }}>
        <h1 style={{ color: t.colors.primary, fontSize: '1.5rem', marginBottom: '1.2rem' }}>⛵ Dina klubbar</h1>

        {clubs === null ? (
          <p style={{ color: t.colors.textMuted }}>Laddar…</p>
        ) : clubs.length === 0 ? (
          <p style={{ color: t.colors.textMuted, marginBottom: '1.5rem' }}>
            Du är inte medlem i någon klubb än — skapa en nedan.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.5rem' }}>
            {clubs.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectClub(c.id)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '0.9rem 1.1rem', borderRadius: t.radius.md,
                  border: `1px solid ${t.colors.border}`, background: t.colors.surface,
                  cursor: 'pointer', textAlign: 'left', fontSize: '1rem', color: t.colors.text,
                }}
              >
                <span style={{ fontWeight: 600 }}>{c.name}</span>
                <span style={{ fontSize: '0.75rem', color: t.colors.textMuted, textTransform: 'uppercase' }}>
                  {c.regattakoll_members?.[0]?.role === 'admin' ? 'Admin' : 'Medlem'}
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
            placeholder="Ny klubb, t.ex. Segelsällskapet Vinden"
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
