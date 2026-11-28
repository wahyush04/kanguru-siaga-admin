import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/auth-context';

export function LoginPage() {
  const { login, authError, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError ?? authError;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim() || !password) {
      setLocalError('Email dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      if (err instanceof Error) {
        setLocalError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark">
            <ShieldCheck size={26} />
          </div>
          <div>
            <span className="eyebrow">Portal Administrasi</span>
            <h1 className="login-title">Kanguru Siaga Admin</h1>
          </div>
        </div>

        <p className="login-subtitle">
          Masuk menggunakan akun Firebase yang memiliki hak akses <code>admin: true</code> untuk
          melihat dan mengelola data sinkronisasi aplikasi Android.
        </p>

        {errorMessage && (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form" noValidate>
          <div className="field-group">
            <label htmlFor="admin-email" className="field-label">
              Email Admin
            </label>
            <div className="input-wrapper">
              <Mail size={16} className="input-icon" />
              <input
                id="admin-email"
                type="email"
                className="text-input with-icon"
                placeholder="kulitech.id@gmail.com"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="admin-password" className="field-label">
              Password
            </label>
            <div className="input-wrapper">
              <Lock size={16} className="input-icon" />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                className="text-input with-icon with-trailing"
                placeholder="Masukkan password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={submitting}
                required
              />
              <button
                type="button"
                className="input-trailing-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>Memverifikasi Akses...</span>
              </>
            ) : (
              <span>Masuk ke Dashboard</span>
            )}
          </button>
        </form>

        <div className="login-footer">
          <span>Project: <code>kanguru-siaga</code></span>
          <span>Auth: Custom Claims</span>
        </div>
      </div>
    </main>
  );
}
