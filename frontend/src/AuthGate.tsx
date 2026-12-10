import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'

export default function AuthGate() {
  const [session, setSession] = useState<any>(null)
  const [checking, setChecking] = useState(true)
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<'owner' | 'tenant'>('owner')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignup, setIsSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session) window.location.replace(data.session.user.user_metadata.role === 'tenant' ? '/tenant.html' : '/dashboard.html')
      setChecking(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) window.location.replace(nextSession.user.user_metadata.role === 'tenant' ? '/tenant.html' : '/dashboard.html')
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  if (!supabase) return <div className="auth-screen"><section className="auth-card"><div className="brand-mark auth-mark">⌂</div><p className="auth-kicker">RENTALHUB WORKSPACE</p><h1>Supabase setup needed</h1><p>Create <code>frontend/.env.local</code> with your Supabase project URL and public anon key, then restart <code>npm.cmd run dev</code>.</p><p className="auth-note">Keep the service-role key out of this app.</p></section></div>

  if (checking) return <div className="auth-screen"><p>Checking your session…</p></div>

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const result = isSignup
      ? await supabase!.auth.signUp({ email, password, options: { data: { full_name: fullName.trim(), role } } })
      : await supabase!.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (result.error) setMessage(result.error.message)
    else if (isSignup && !result.data.session) setMessage('Check your email to confirm your account, then sign in.')
  }

  if (session) return <div className="auth-screen"><p>Opening your workspace…</p></div>

  return <div className="auth-screen"><section className="auth-card"><div className="brand-mark auth-mark">⌂</div><p className="auth-kicker">RENTALHUB WORKSPACE</p><h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1><p className="auth-subtitle">Sign in to view rental records stored in Supabase.</p>
    <form onSubmit={submit} className="auth-form">
      {isSignup && <><label>Full name<input required value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" /></label><label>Account type<select value={role} onChange={(event) => setRole(event.target.value as 'owner' | 'tenant')}><option value="owner">Property owner</option><option value="tenant">Tenant</option></select></label></>}
      <label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
      <label>Password<input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isSignup ? 'new-password' : 'current-password'} /></label>
      {message && <p className="auth-message">{message}</p>}
      <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}</button>
    </form><button className="auth-switch" onClick={() => { setIsSignup((value) => !value); setMessage('') }}>{isSignup ? 'Already registered? Sign in' : 'New here? Create an account'}</button>
  </section></div>
}
