import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, errorMessage, type FieldErrors } from '../lib/http';
import { InputField } from '../ui/Field';
import { Notice } from '../ui/Notice';
import { SignPlate } from '../ui/SignPlate';
import { useAuth } from './AuthContext';
import './auth.css';

type Mode = 'signin' | 'register';

const COPY: Record<Mode, { title: string; submit: string; busy: string; switchPrompt: string; switchLink: string; switchTo: string }> = {
  signin: {
    title: 'Sign in to Signpost',
    submit: 'Sign in',
    busy: 'Signing in…',
    switchPrompt: 'New here?',
    switchLink: 'Create an account',
    switchTo: '/register',
  },
  register: {
    title: 'Create your Signpost account',
    submit: 'Create account',
    busy: 'Creating your account…',
    switchPrompt: 'Already have an account?',
    switchLink: 'Sign in',
    switchTo: '/signin',
  },
};

export function AuthPage({ mode }: { mode: Mode }) {
  const { status, signIn, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const copy = COPY[mode];
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/';

  if (status === 'signed-in') return <Navigate to={returnTo} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    setFields({});
    try {
      await (mode === 'signin' ? signIn : register)({ email, password });
      navigate(returnTo, { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 400) setFields(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth__story" aria-label="How Signpost works">
        <p className="auth__brand">Signpost</p>
        <h2 className="auth__claim">Photograph a sign. Keep its words. Review them where you found them.</h2>
        <figure className="auth__example">
          <SignPlate sub="exit">출구</SignPlate>
          <figcaption>
            Saved at Gongneung Station, exit 2. Comes back for review in 3 days, first in line when you walk past
            again.
          </figcaption>
        </figure>
      </section>

      <section className="auth__panel">
        <form className="auth__form" onSubmit={submit} noValidate>
          <h1>{copy.title}</h1>
          {error && <Notice tone="error">{error}</Notice>}
          <InputField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fields.email}
            required
          />
          <InputField
            label="Password"
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            hint={mode === 'register' ? 'At least 8 characters.' : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fields.password}
            required
          />
          <button type="submit" className="button button--primary button--large button--block" disabled={busy}>
            {busy ? copy.busy : copy.submit}
          </button>
          <p className="auth__switch">
            {copy.switchPrompt} <Link to={copy.switchTo}>{copy.switchLink}</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
