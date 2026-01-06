import { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Configure axios to send cookies
axios.defaults.withCredentials = true;

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [clientUser, setClientUser] = useState(null);
  const [musicianUser, setMusicianUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    setLoading(true);
    
    // Check for musician JWT token
    const musicianToken = localStorage.getItem("showtime_musician_token");
    if (musicianToken) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${musicianToken}`;
      try {
        const res = await axios.get(`${API}/auth/me`);
        if (res.data.role === "admin") {
          setMusicianUser(res.data);
        }
      } catch {
        localStorage.removeItem("showtime_musician_token");
        delete axios.defaults.headers.common["Authorization"];
      }
    }
    
    // Check for client session via cookie
    try {
      const res = await axios.get(`${API}/auth/me`);
      if (res.data.user_id) {
        setClientUser(res.data);
      }
    } catch {
      // No client session
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Musician login (JWT)
  const musicianLogin = async (username, password) => {
    const response = await axios.post(`${API}/auth/login`, { username, password });
    const { access_token } = response.data;
    localStorage.setItem("showtime_musician_token", access_token);
    axios.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;
    
    const userResponse = await axios.get(`${API}/auth/me`);
    setMusicianUser(userResponse.data);
    return userResponse.data;
  };

  const musicianLogout = () => {
    localStorage.removeItem("showtime_musician_token");
    delete axios.defaults.headers.common["Authorization"];
    setMusicianUser(null);
  };

  // Client login (Google OAuth)
  const clientLoginWithGoogle = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const processClientSession = async (sessionId) => {
    try {
      const response = await axios.post(`${API}/auth/client/session`, { session_id: sessionId });
      setClientUser(response.data);
      return response.data;
    } catch (error) {
      console.error("Session processing error:", error);
      throw error;
    }
  };

  const clientLogout = async () => {
    try {
      await axios.post(`${API}/auth/client/logout`);
    } catch (error) {
      console.error("Logout error:", error);
    }
    setClientUser(null);
  };

  return (
    <AuthContext.Provider value={{ 
      clientUser, 
      musicianUser,
      musicianLogin, 
      musicianLogout,
      clientLoginWithGoogle,
      processClientSession,
      clientLogout,
      isClientAuthenticated: !!clientUser,
      isMusicianAuthenticated: !!musicianUser, 
      loading,
      checkAuth
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
