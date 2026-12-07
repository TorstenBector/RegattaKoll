import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { theme as t } from '../theme'

export default function Login({ onBack }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  async function handleSend(e) {
    e.preventDefault()
    if (!email.trim()) return
    setSending(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setSending(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: t.colors.bg, padding: '1.5rem',
    }}>
      <div style={{
        width: '100%', maxWidth: '360px', background: t.colors.surface,
        border: `1px solid ${t.colors.border}`, borderRadius: t.radius.lg,
        padding: '2rem', boxShadow: t.shadow.md, textAlign: 'center',
      }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>⛵</div>
        <h1 style={{ color: t.colors.primary, fontSize: '1.6rem', margin: '0 0 0.3rem' }}>RegattaKoll</h1>
        <p style={{ color: t.colors.textMuted, fontSize: '0.9rem', margin: '0 0 1.5rem' }}>
          Kappseglingsbanor för din klubb
        </p>

        {sent ? (
          <p style={{ color: t.colors.text, fontSize: '0.95rem', lineHeight: 1.5 }}>
            Kolla din inkorg — vi har skickat en inloggningslänk till <strong>{email}</strong>.
          </p>
        ) : (
          <form onSubmit={handleSend}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="din@epost.se"
              required
              style={{
                width: '100%', padding: '0.7rem 0.9rem', borderRadius: t.radius.sm,
                border: `1px solid ${t.colors.border}`, fontSize: '1rem',
                marginBottom: '0.9rem', boxSizing: 'border-box',
              }}
            />
            <button
              type="submit"
              disabled={sending}
              style={{
                width: '100%', padding: '0.75rem', borderRadius: t.radius.sm, border: 'none',
                background: t.colors.primary, color: t.colors.textOnPrimary,
                fontWeight: 700, fontSize: '1rem', cursor: sending ? 'default' : 'pointer',
                opacity: sending ? 0.7 : 1,
              }}
            >
              {sending ? 'Skickar…' : 'Skicka inloggningslänk'}
            </button>
            {error && (
              <p style={{ color: t.colors.danger, fontSize: '0.85rem', marginTop: '0.8rem' }}>{error}</p>
            )}
          </form>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{ marginTop: '1.2rem', background: 'none', border: 'none', color: t.colors.textMuted, fontSize: '0.85rem', cursor: 'pointer' }}
          >
            ← Vad är RegattaKoll?
          </button>
        )}
      </div>
    </div>
  )
}
