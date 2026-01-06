import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import Login from "./pages/Login";
import MusicianDashboard from "./pages/MusicianDashboard";
import Repertoire from "./pages/Repertoire";
import ClientCatalog from "./pages/ClientCatalog";
import AuthCallback from "./pages/AuthCallback";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import "./App.css";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH

const ProtectedMusicianRoute = ({ children }) => {
  const { isMusicianAuthenticated, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="text-zinc-400">Carregando...</div>
      </div>
    );
  }
  
  return isMusicianAuthenticated ? children : <Navigate to="/login" />;
};

function AppRouter() {
  const location = useLocation();
  
  // Check URL fragment for session_id (Google OAuth callback)
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }
  
  return (
    <Routes>
      <Route path="/" element={<ClientCatalog />} />
      <Route path="/login" element={<Login />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedMusicianRoute>
            <MusicianDashboard />
          </ProtectedMusicianRoute>
        }
      />
      <Route
        path="/repertoire"
        element={
          <ProtectedMusicianRoute>
            <Repertoire />
          </ProtectedMusicianRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-zinc-950 stage-pattern">
          <AppRouter />
          <Toaster 
            position="top-center" 
            richColors 
            theme="dark"
            toastOptions={{
              style: {
                background: '#18181B',
                border: '1px solid rgba(255,255,255,0.1)',
              }
            }}
          />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
