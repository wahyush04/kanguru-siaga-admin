import { useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from '../firebase';
import { AuthContext } from './auth-context';

function mapAuthErrorMessage(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password salah. Silakan periksa kembali.';
    case 'auth/invalid-email':
      return 'Format email tidak valid.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan coba beberapa saat lagi.';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke Firebase. Periksa koneksi internet Anda.';
    default:
      return 'Gagal masuk. Silakan coba lagi.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        const tokenResult = await currentUser.getIdTokenResult(true);
        const hasAdminClaim = tokenResult.claims.admin === true;

        if (!hasAdminClaim) {
          await signOut(auth);
          setUser(null);
          setIsAdmin(false);
          setAuthError(
            'Akses ditolak: akun ini tidak memiliki role admin (custom claim admin: true).',
          );
        } else {
          setUser(currentUser);
          setIsAdmin(true);
          setAuthError(null);
        }
      } catch {
        setUser(null);
        setIsAdmin(false);
        setAuthError('Gagal memverifikasi hak akses admin. Silakan login ulang.');
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  async function login(email: string, password: string): Promise<void> {
    setAuthError(null);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenResult = await credential.user.getIdTokenResult(true);
      if (tokenResult.claims.admin !== true) {
        await signOut(auth);
        const msg =
          'Akses ditolak: akun ini tidak memiliki role admin (custom claim admin: true).';
        setAuthError(msg);
        throw new Error(msg);
      }
      setUser(credential.user);
      setIsAdmin(true);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Akses ditolak')) {
        throw err;
      }
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : undefined;
      const message = mapAuthErrorMessage(code);
      setAuthError(message);
      throw new Error(message);
    }
  }

  async function logout(): Promise<void> {
    setAuthError(null);
    await signOut(auth);
    setUser(null);
    setIsAdmin(false);
  }

  function clearError(): void {
    setAuthError(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        loading,
        authError,
        login,
        logout,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
