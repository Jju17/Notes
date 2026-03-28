import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotesPage } from './pages/NotesPage';
import { loginUrl } from './services/api';
import { LogIn, BookOpen } from 'lucide-react';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <BookOpen size={48} />
          <h1>AI Notes</h1>
          <p>Your intelligent note-taking companion</p>
          <a href={loginUrl()} className="btn primary login-btn">
            <LogIn size={18} />
            Sign in with Microsoft
          </a>
        </div>
      </div>
    );
  }

  return <NotesPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
