import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { showToast } from '../components/Toaster';
import { useSeo } from '../utils/seo';

/**
 * Email-confirmation and recovery link handler.
 *
 * Supabase confirmation and recovery links land here from email. The page
 * verifies the token server-side, then sends recovery links to the password
 * reset screen and confirmation links to sign in.
 */

const AuthConfirm: React.FC = () => {
  // One-time auth relay: no content, no index, correct canonical even when
  // reached through client-side navigation.
  useSeo({
    title: 'Confirming account — Zen',
    description: 'Confirming your Zen account.',
    canonicalPath: '/auth/confirm',
    noindex: true,
  });
  const navigate = useNavigate();
  const [state, setState] = useState<'verifying' | 'verified' | 'error'>('verifying');
  const [isRecovery, setIsRecovery] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Supabase also delivers tokens in the URL hash for some templates.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const tokenHash = params.get('token_hash') || hash.get('token_hash') || '';
    const type = (params.get('type') || hash.get('type') || 'signup') as 'signup' | 'email' | 'recovery';
    const code = params.get('code') || hash.get('code');
    const recovery = type === 'recovery';
    setIsRecovery(recovery);

    if (!isSupabaseConfigured || (!tokenHash && !code)) {
      setState('error');
      return;
    }
    void (async () => {
      try {
        const callback = code
          ? supabase.auth.exchangeCodeForSession(code)
          : supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as 'signup' | 'email' | 'recovery' });
        const { error } = await callback;
        if (error) {
          setState('error');
          return;
        }
        if (recovery) {
          navigate('/auth/new-password?type=recovery', { replace: true });
          return;
        }
        setState('verified');
        showToast('Email verified. You can sign in now.', { type: 'success' });
      } catch {
        setState('error');
      }
    })();
  }, [navigate]);

  return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center', padding: 24 }}>
      <h1 style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--global-text)' }}>
        {state === 'verifying' && (isRecovery ? 'Verifying your reset link…' : 'Verifying your email…')}
        {state === 'verified' && 'Email verified ✓'}
        {state === 'error' && 'We could not verify this link'}
      </h1>
      <p style={{ color: 'var(--global-text-muted-strong)', maxWidth: 480, lineHeight: 1.5 }}>
        {state === 'verifying' && 'One moment — checking this link with the server.'}
        {state === 'verified' && 'Your account is confirmed on the server. You can sign in on the web right now.'}
        {state === 'error' && 'This link is invalid or has expired. Open the latest email from Zen and try again.'}
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link to='/login' style={{ padding: '12px 22px', borderRadius: 10, background: 'var(--primary-accent)', color: 'var(--global-primary-bg)', fontWeight: 700, textDecoration: 'none' }}>
          Go to sign in
        </Link>
      </div>
    </div>
  );
};

export default AuthConfirm;
