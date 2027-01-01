import React, { useState } from 'react';
import { Lock, Mail, Wallet } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function AuthView() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const isUnconfirmedError =
    error !== null && error.toLowerCase().includes('email not confirmed');

  const handleResend = async () => {
    if (!supabase || !email.trim()) return;
    setResending(true);
    setError(null);
    setMessage(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (resendErr) setError(resendErr.message);
      else setMessage('Confirmation email resent! Check your inbox and spam folder.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) setError(signInError.message);
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setMessage(
            'Account created! Please check your email to confirm, then sign in.'
          );
          setMode('signin');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="app-shell"
      style={{
        display: 'grid',
        placeItems: 'center',
        padding: 18,
      }}
    >
      <div className="ambient-canvas" aria-hidden="true" />

      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: 380,
          padding: '24px 20px 20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            marginBottom: 18,
          }}
        >
          <div
            className="brand-mark"
            style={{ width: 44, height: 44, borderRadius: 15, marginBottom: 10 }}
          >
            <Wallet size={22} />
          </div>
          <h1 className="brand-title" style={{ fontSize: '1.18rem' }}>
            Tcash · Expense Tracker
          </h1>
          <p className="section-meta" style={{ margin: '4px 0 0' }}>
            Sync your accounts &amp; daily cashflow securely with Supabase
          </p>
        </div>

        <div className="segmented-bar" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`segmented-btn ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setMode('signin');
              setError(null);
              setMessage(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError(null);
              setMessage(null);
            }}
          >
            Create Account
          </button>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">
              Email
            </label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={14}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                id="auth-email"
                type="email"
                className="glass-input"
                style={{ paddingLeft: 32 }}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="auth-password">
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={14}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                id="auth-password"
                type="password"
                className="glass-input"
                style={{ paddingLeft: 32 }}
                placeholder="Minimum 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {error && (
            <div
              className="glass-card tint-rose"
              style={{
                padding: '8px 10px',
                fontSize: '0.76rem',
                fontWeight: 600,
                color: 'var(--debit)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <span>{error}</span>
              {isUnconfirmedError && (
                <button
                  type="button"
                  disabled={resending}
                  className="btn-glass"
                  style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: '0.72rem' }}
                  onClick={handleResend}
                >
                  {resending ? 'Sending...' : 'Resend confirmation email'}
                </button>
              )}
            </div>
          )}

          {message && (
            <div
              className="glass-card tint-mint"
              style={{
                padding: '8px 10px',
                fontSize: '0.76rem',
                fontWeight: 600,
                color: 'var(--credit)',
              }}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary-glass"
            style={{ width: '100%', padding: '11px 16px', marginTop: 2 }}
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In to Tcash'
                : 'Create Tcash Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
