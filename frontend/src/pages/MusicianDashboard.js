import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Play, Pause, Square, Clock, Music, ListMusic, 
  Check, X, MessageSquare, DollarSign, LogOut, Settings, User
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { ScrollArea } from "../components/ui/scroll-area";
import { useAuth } from "../contexts/AuthContext";
import Logo from "../components/Logo";
import Footer from "../components/Footer";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function MusicianDashboard() {
  const [presentation, setPresentation] = useState({ status: "idle" });
  const [requests, setRequests] = useState([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [pauseTime, setPauseTime] = useState(0);
  const { logout } = useAuth();
  const navigate = useNavigate();

  const fetchPresentation = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/presentation/current`);
      setPresentation(res.data);
    } catch (error) {
      console.error("Error fetching presentation:", error);
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/requests?status=pending`);
      const paidRes = await axios.get(`${API}/requests?status=paid`);
      setRequests([...res.data, ...paidRes.data].sort((a, b) => b.priority - a.priority || new Date(a.created_at) - new Date(b.created_at)));
    } catch (error) {
      console.error("Error fetching requests:", error);
    }
  }, []);

  useEffect(() => {
    fetchPresentation();
    fetchRequests();
    const interval = setInterval(() => {
      fetchPresentation();
      fetchRequests();
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchPresentation, fetchRequests]);

  useEffect(() => {
    let timer;
    if (presentation.status === "active" && presentation.started_at) {
      timer = setInterval(() => {
        const started = new Date(presentation.started_at).getTime();
        const now = Date.now();
        const totalPause = (presentation.total_pause_time || 0) * 1000;
        setElapsedTime(Math.floor((now - started - totalPause) / 1000));
        setPauseTime(presentation.total_pause_time || 0);
      }, 1000);
    } else if (presentation.status === "paused" && presentation.paused_at) {
      const started = new Date(presentation.started_at).getTime();
      const paused = new Date(presentation.paused_at).getTime();
      const totalPause = (presentation.total_pause_time || 0) * 1000;
      setElapsedTime(Math.floor((paused - started - totalPause) / 1000));
    }
    return () => clearInterval(timer);
  }, [presentation]);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    }
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleStart = async () => {
    try {
      await axios.post(`${API}/presentation/start`);
      toast.success("Apresentação iniciada!");
      fetchPresentation();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao iniciar");
    }
  };

  const handlePause = async () => {
    try {
      await axios.post(`${API}/presentation/pause`);
      toast.info("Apresentação pausada");
      fetchPresentation();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao pausar");
    }
  };

  const handleResume = async () => {
    try {
      await axios.post(`${API}/presentation/resume`);
      toast.success("Apresentação retomada!");
      fetchPresentation();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao retomar");
    }
  };

  const handleEnd = async () => {
    try {
      await axios.post(`${API}/presentation/end`);
      toast.success("Apresentação finalizada!");
      fetchPresentation();
      setElapsedTime(0);
      setPauseTime(0);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao finalizar");
    }
  };

  const handleAccept = async (requestId) => {
    try {
      await axios.post(`${API}/requests/${requestId}/accept`);
      toast.success("Pedido aceito!");
      fetchRequests();
    } catch (error) {
      toast.error("Erro ao aceitar pedido");
    }
  };

  const handleReject = async (requestId) => {
    try {
      await axios.post(`${API}/requests/${requestId}/reject`);
      toast.info("Pedido recusado");
      fetchRequests();
    } catch (error) {
      toast.error("Erro ao recusar pedido");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getPriorityBadge = (priority, tipAmount) => {
    if (priority === 2) {
      return <Badge className="priority-high">PIX + Msg</Badge>;
    }
    if (priority === 1) {
      return <Badge className="priority-medium">PIX R${tipAmount}</Badge>;
    }
    return <Badge className="priority-low">Sem gorjeta</Badge>;
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-800 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <Logo size="small" />
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/repertoire")}
              className="text-zinc-400 hover:text-white"
              data-testid="nav-repertoire"
            >
              <Settings className="w-4 h-4 mr-2" />
              Repertório
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-zinc-400 hover:text-red-400"
              data-testid="nav-logout"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Presentation Control */}
          <Card className="lg:col-span-1 bg-zinc-900/50 border-zinc-800 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Music className="w-5 h-5 text-blue-500" />
                Controle da Apresentação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Timer Display */}
              <div className="text-center space-y-2">
                <div className={`text-5xl font-mono font-bold ${presentation.status === "active" ? "text-green-400" : presentation.status === "paused" ? "text-yellow-400" : "text-zinc-500"}`}>
                  {formatTime(elapsedTime)}
                </div>
                <div className="flex items-center justify-center gap-4 text-sm">
                  <span className="text-zinc-500">
                    <Clock className="w-4 h-4 inline mr-1" />
                    Pausas: {formatTime(pauseTime)}
                  </span>
                </div>
                <Badge 
                  className={
                    presentation.status === "active" ? "bg-green-600" : 
                    presentation.status === "paused" ? "bg-yellow-600" : 
                    "bg-zinc-700"
                  }
                  data-testid="presentation-status"
                >
                  {presentation.status === "active" ? "AO VIVO" : 
                   presentation.status === "paused" ? "PAUSADO" : 
                   "AGUARDANDO"}
                </Badge>
              </div>

              {/* Control Buttons */}
              <div className="flex flex-col gap-3">
                {presentation.status === "idle" && (
                  <Button
                    onClick={handleStart}
                    className="w-full bg-green-600 hover:bg-green-700 text-white neon-green btn-press"
                    data-testid="btn-start-presentation"
                  >
                    <Play className="w-5 h-5 mr-2" />
                    Iniciar Apresentação
                  </Button>
                )}
                
                {presentation.status === "active" && (
                  <>
                    <Button
                      onClick={handlePause}
                      className="w-full bg-yellow-600 hover:bg-yellow-700 text-white btn-press"
                      data-testid="btn-pause-presentation"
                    >
                      <Pause className="w-5 h-5 mr-2" />
                      Pausar
                    </Button>
                    <Button
                      onClick={handleEnd}
                      variant="destructive"
                      className="w-full neon-red btn-press"
                      data-testid="btn-end-presentation"
                    >
                      <Square className="w-5 h-5 mr-2" />
                      Finalizar
                    </Button>
                  </>
                )}
                
                {presentation.status === "paused" && (
                  <>
                    <Button
                      onClick={handleResume}
                      className="w-full bg-green-600 hover:bg-green-700 text-white neon-green btn-press"
                      data-testid="btn-resume-presentation"
                    >
                      <Play className="w-5 h-5 mr-2" />
                      Retomar
                    </Button>
                    <Button
                      onClick={handleEnd}
                      variant="destructive"
                      className="w-full neon-red btn-press"
                      data-testid="btn-end-presentation"
                    >
                      <Square className="w-5 h-5 mr-2" />
                      Finalizar
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Request Queue */}
          <Card className="lg:col-span-2 bg-zinc-900/50 border-zinc-800 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-lg">
                  <ListMusic className="w-5 h-5 text-purple-500" />
                  Fila de Pedidos
                </span>
                <Badge variant="outline" className="border-zinc-700">
                  {requests.length} pedidos
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px] pr-4">
                <AnimatePresence>
                  {requests.length === 0 ? (
                    <div className="text-center py-12 text-zinc-500">
                      <ListMusic className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum pedido na fila</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {requests.map((request, index) => (
                        <motion.div
                          key={request.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -100 }}
                          transition={{ delay: index * 0.05 }}
                          className={`p-4 rounded-xl border card-hover ${
                            request.priority === 2 ? "border-yellow-500/30 bg-yellow-500/5" :
                            request.priority === 1 ? "border-blue-500/30 bg-blue-500/5" :
                            "border-zinc-800 bg-zinc-900/50"
                          }`}
                          data-testid={`request-item-${request.id}`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                {getPriorityBadge(request.priority, request.tip_amount)}
                                {request.status === "paid" && (
                                  <Badge className="bg-green-600">PAGO</Badge>
                                )}
                              </div>
                              <h4 className="font-semibold text-white truncate">{request.song_title}</h4>
                              <p className="text-sm text-zinc-400 truncate">{request.song_artist}</p>
                              
                              {/* Client info */}
                              <div className="flex items-center gap-2 mt-2 text-xs text-zinc-500">
                                <User className="w-3 h-3" />
                                <span>{request.user_name || "Cliente"}</span>
                              </div>
                              
                              {request.message && (
                                <div className="mt-2 p-2 bg-zinc-800/50 rounded-lg">
                                  <div className="flex items-start gap-2">
                                    <MessageSquare className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                                    <p className="text-sm text-zinc-300 italic">"{request.message}"</p>
                                  </div>
                                </div>
                              )}
                              
                              {request.tip_amount > 0 && (
                                <div className="flex items-center gap-1 mt-2 text-green-400 text-sm">
                                  <DollarSign className="w-4 h-4" />
                                  R$ {request.tip_amount.toFixed(2)}
                                </div>
                              )}
                            </div>
                            
                            <div className="flex flex-col gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleAccept(request.id)}
                                className="bg-green-600 hover:bg-green-700 text-white btn-press"
                                data-testid={`btn-accept-${request.id}`}
                              >
                                <Check className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleReject(request.id)}
                                className="btn-press"
                                data-testid={`btn-reject-${request.id}`}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </AnimatePresence>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
