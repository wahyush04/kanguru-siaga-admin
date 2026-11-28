import { Loader2 } from 'lucide-react';
import { useAuth } from './contexts/auth-context';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import './App.css';

function App() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <main className="loading-screen">
        <Loader2 size={28} className="spin" />
        <p>Memverifikasi sesi admin...</p>
      </main>
    );
  }

  if (!user || !isAdmin) {
    return <LoginPage />;
  }

  return <DashboardPage />;
}

export default App;
