import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH

export default function AuthCallback() {
  const { processClientSession } = useAuth();
  const navigate = useNavigate();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processSession = async () => {
      try {
        // Extract session_id from URL fragment
        const hash = window.location.hash;
        const sessionIdMatch = hash.match(/session_id=([^&]+)/);
        
        if (!sessionIdMatch) {
          toast.error("Sessão inválida");
          navigate("/");
          return;
        }
        
        const sessionId = sessionIdMatch[1];
        
        // Process the session
        await processClientSession(sessionId);
        
        toast.success("Login realizado com sucesso!");
        
        // Clean URL and redirect to main page
        window.history.replaceState(null, "", "/");
        navigate("/", { replace: true });
        
      } catch (error) {
        console.error("Auth callback error:", error);
        toast.error("Erro ao processar login. Tente novamente.");
        navigate("/");
      }
    };

    processSession();
  }, [processClientSession, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="text-center">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500 mx-auto mb-4" />
        <p className="text-zinc-400">Processando login...</p>
      </div>
    </div>
  );
}
