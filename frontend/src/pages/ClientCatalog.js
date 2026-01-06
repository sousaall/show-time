import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { 
  Search, Music, Clock, Send, Copy, Check, 
  DollarSign, MessageSquare, Sparkles, AlertCircle,
  LogOut, User, ChevronRight
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { ScrollArea } from "../components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../components/ui/sheet";
import { useAuth } from "../contexts/AuthContext";
import Logo from "../components/Logo";
import Footer from "../components/Footer";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Configure axios to send cookies
axios.defaults.withCredentials = true;

export default function ClientCatalog() {
  const [songs, setSongs] = useState([]);
  const [filteredSongs, setFilteredSongs] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("todas");
  const [presentation, setPresentation] = useState(null);
  const [cycleInfo, setCycleInfo] = useState({ requests_in_cycle: 0, time_remaining: 1200, can_request: true, logged_in: false });
  const [selectedSong, setSelectedSong] = useState(null);
  const [tipAmount, setTipAmount] = useState(0);
  const [message, setMessage] = useState("");
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("pending");
  const navigate = useNavigate();
  
  const { clientUser, clientLoginWithGoogle, clientLogout, isClientAuthenticated } = useAuth();

  const fetchSongs = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/songs`);
      setSongs(res.data);
    } catch (error) {
      console.error("Error fetching songs:", error);
    }
  }, []);

  const fetchPresentation = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/presentation/current`);
      setPresentation(res.data);
    } catch (error) {
      console.error("Error fetching presentation:", error);
    }
  }, []);

  const fetchCycleInfo = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/client/cycle`);
      setCycleInfo(res.data);
    } catch (error) {
      console.error("Error fetching cycle info:", error);
    }
  }, []);

  useEffect(() => {
    fetchSongs();
    fetchPresentation();
    fetchCycleInfo();
    
    const interval = setInterval(() => {
      fetchPresentation();
      fetchCycleInfo();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [fetchSongs, fetchPresentation, fetchCycleInfo]);

  useEffect(() => {
    let filtered = songs;
    
    if (activeTab !== "todas") {
      filtered = filtered.filter(song => song.category === activeTab);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        song => 
          song.title.toLowerCase().includes(term) || 
          song.artist.toLowerCase().includes(term)
      );
    }
    
    setFilteredSongs(filtered);
  }, [songs, activeTab, searchTerm]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCycleInfo(prev => ({
        ...prev,
        time_remaining: Math.max(0, prev.time_remaining - 1)
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const openRequestDialog = (song) => {
    if (!isClientAuthenticated) {
      toast.info("Faça login para pedir músicas");
      clientLoginWithGoogle();
      return;
    }
    setSelectedSong(song);
    setTipAmount(0);
    setMessage("");
    setIsRequestDialogOpen(true);
  };

  const handleRequest = async () => {
    if (!selectedSong) return;
    
    setLoading(true);
    try {
      const res = await axios.post(`${API}/requests`, {
        song_id: selectedSong.id,
        tip_amount: tipAmount,
        message: tipAmount >= 10 ? message : null
      });
      
      setIsRequestDialogOpen(false);
      
      if (tipAmount > 0 && res.data.pix_qr_code) {
        setPaymentData(res.data);
        setPaymentStatus("pending");
        setIsPaymentDialogOpen(true);
      } else {
        toast.success("Pedido enviado com sucesso!");
        fetchCycleInfo();
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao enviar pedido");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPix = async () => {
    if (paymentData?.pix_copy_paste) {
      try {
        await navigator.clipboard.writeText(paymentData.pix_copy_paste);
        setCopied(true);
        toast.success("Código PIX copiado!");
      } catch (err) {
        // Fallback for browsers without clipboard permission
        const textArea = document.createElement("textarea");
        textArea.value = paymentData.pix_copy_paste;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        setCopied(true);
        toast.success("Código PIX copiado!");
      }
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const simulatePayment = async () => {
    if (!paymentData?.payment_id) return;
    
    try {
      await axios.post(`${API}/payment/${paymentData.payment_id}/simulate-approval`);
      setPaymentStatus("approved");
      toast.success("Pagamento confirmado! Seu pedido foi enviado.");
      setTimeout(() => {
        setIsPaymentDialogOpen(false);
        fetchCycleInfo();
      }, 2000);
    } catch (error) {
      toast.error("Erro ao processar pagamento");
    }
  };

  const getCategoryLabel = (value) => {
    switch (value) {
      case "nacional": return "Nacional";
      case "internacional": return "Internacional";
      case "melhor_versao": return "Melhor Versão";
      default: return value;
    }
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case "nacional": return "bg-green-600";
      case "internacional": return "bg-blue-600";
      case "melhor_versao": return "bg-purple-600";
      default: return "bg-zinc-600";
    }
  };

  const isShowActive = presentation?.status === "active" || presentation?.status === "paused";

  const handleLogout = async () => {
    await clientLogout();
    toast.success("Logout realizado");
  };

  return (
    <div className="min-h-screen flex flex-col safe-area-inset">
      {/* Header - Mobile optimized */}
      <header className="bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-800 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <Logo size="small" />
            
            <div className="flex items-center gap-2">
              {isClientAuthenticated ? (
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="sm" className="flex items-center gap-2 px-2">
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={clientUser?.picture} />
                        <AvatarFallback className="bg-blue-600 text-white text-xs">
                          {clientUser?.name?.charAt(0) || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="bg-zinc-900 border-zinc-800">
                    <SheetHeader>
                      <SheetTitle className="text-white">Minha Conta</SheetTitle>
                    </SheetHeader>
                    <div className="py-6 space-y-6">
                      <div className="flex items-center gap-4">
                        <Avatar className="w-16 h-16">
                          <AvatarImage src={clientUser?.picture} />
                          <AvatarFallback className="bg-blue-600 text-white text-xl">
                            {clientUser?.name?.charAt(0) || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-white">{clientUser?.name}</p>
                          <p className="text-sm text-zinc-400">{clientUser?.email}</p>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="p-3 bg-zinc-800/50 rounded-lg">
                          <p className="text-sm text-zinc-400">Pedidos neste ciclo</p>
                          <p className="text-xl font-bold text-white">{cycleInfo.requests_in_cycle}/2</p>
                        </div>
                        <div className="p-3 bg-zinc-800/50 rounded-lg">
                          <p className="text-sm text-zinc-400">Tempo restante</p>
                          <p className="text-xl font-bold text-white font-mono">{formatTime(cycleInfo.time_remaining)}</p>
                        </div>
                      </div>
                      
                      <Button
                        onClick={handleLogout}
                        variant="destructive"
                        className="w-full"
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Sair
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>
              ) : (
                <Button
                  onClick={clientLoginWithGoogle}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white h-10 px-4"
                  data-testid="btn-google-login"
                >
                  <User className="w-4 h-4 mr-2" />
                  Entrar
                </Button>
              )}
              
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/login")}
                className="text-zinc-500 hover:text-zinc-300 text-xs hidden sm:flex"
              >
                Área do Músico
              </Button>
            </div>
          </div>
          
          {/* Status Bar */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              {isShowActive ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className="text-green-400 text-sm font-medium">Show ao Vivo</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-zinc-600"></span>
                  <span className="text-zinc-500 text-sm">Aguardando show</span>
                </>
              )}
            </div>
            
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-1 text-zinc-400">
                <Clock className="w-4 h-4" />
                <span className="font-mono">{formatTime(cycleInfo.time_remaining)}</span>
              </div>
              <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                {cycleInfo.requests_in_cycle}/2
              </Badge>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-4">
        {!isShowActive ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-yellow-500 rounded-full blur-2xl opacity-30 animate-pulse-glow" />
              <Music className="relative w-20 h-20 text-zinc-600" />
            </div>
            <h2 className="text-2xl font-bold text-zinc-300 mb-2">Aguardando o Show</h2>
            <p className="text-zinc-500 max-w-md px-4">
              O músico ainda não iniciou a apresentação. Quando o show começar, você poderá fazer pedidos de músicas aqui.
            </p>
            
            {!isClientAuthenticated && (
              <Button
                onClick={clientLoginWithGoogle}
                className="mt-6 bg-blue-600 hover:bg-blue-700"
                data-testid="btn-login-waiting"
              >
                <User className="w-4 h-4 mr-2" />
                Fazer Login com Google
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Search - Mobile optimized */}
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                placeholder="Buscar músicas..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-12 h-12 bg-zinc-900/50 border-zinc-800 text-base rounded-xl"
                data-testid="search-songs-client"
              />
            </div>

            {/* Category Tabs - Horizontal scroll for mobile */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="bg-zinc-900 border border-zinc-800 w-full overflow-x-auto flex-nowrap justify-start p-1">
                <TabsTrigger value="todas" className="data-[state=active]:bg-zinc-800 whitespace-nowrap px-4">
                  Todas
                </TabsTrigger>
                <TabsTrigger value="nacional" className="data-[state=active]:bg-green-600/20 whitespace-nowrap px-4">
                  Nacionais
                </TabsTrigger>
                <TabsTrigger value="internacional" className="data-[state=active]:bg-blue-600/20 whitespace-nowrap px-4">
                  Internacionais
                </TabsTrigger>
                <TabsTrigger value="melhor_versao" className="data-[state=active]:bg-purple-600/20 whitespace-nowrap px-4">
                  Melhores
                </TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="mt-4">
                <ScrollArea className="h-[calc(100vh-300px)]">
                  <AnimatePresence>
                    {filteredSongs.length === 0 ? (
                      <div className="text-center py-12 text-zinc-500">
                        <Music className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>Nenhuma música encontrada</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredSongs.map((song, index) => (
                          <motion.div
                            key={song.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ delay: index * 0.02 }}
                          >
                            <Card 
                              className="bg-zinc-900/50 border-zinc-800 card-hover cursor-pointer active:scale-[0.98] transition-transform"
                              onClick={() => openRequestDialog(song)}
                              data-testid={`song-card-${song.id}`}
                            >
                              <CardContent className="p-4 flex items-center justify-between">
                                <div className="flex-1 min-w-0 mr-3">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge className={`${getCategoryColor(song.category)} text-xs`}>
                                      {getCategoryLabel(song.category)}
                                    </Badge>
                                  </div>
                                  <h4 className="font-semibold text-white truncate">{song.title}</h4>
                                  <p className="text-sm text-zinc-400 truncate">{song.artist}</p>
                                </div>
                                <Button
                                  size="icon"
                                  className="bg-blue-600 hover:bg-blue-700 h-12 w-12 rounded-xl flex-shrink-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openRequestDialog(song);
                                  }}
                                  data-testid={`btn-request-${song.id}`}
                                >
                                  <Send className="w-5 h-5" />
                                </Button>
                              </CardContent>
                            </Card>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </AnimatePresence>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      {/* Request Dialog - Mobile optimized */}
      <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 max-w-md mx-4 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Music className="w-5 h-5 text-blue-500" />
              Pedir Música
            </DialogTitle>
          </DialogHeader>
          
          {selectedSong && (
            <div className="space-y-5 py-4">
              {/* Song Info */}
              <div className="p-4 bg-zinc-800/50 rounded-xl">
                <h3 className="font-bold text-lg text-white">{selectedSong.title}</h3>
                <p className="text-zinc-400">{selectedSong.artist}</p>
              </div>

              {/* Tip Amount */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-green-500" />
                    Gorjeta (opcional)
                  </Label>
                  <span className="text-2xl font-bold text-green-400 font-mono">
                    R$ {tipAmount.toFixed(2)}
                  </span>
                </div>
                
                <div className="grid grid-cols-5 gap-2">
                  {[0, 5, 10, 20, 50].map((amount) => (
                    <Button
                      key={amount}
                      size="sm"
                      variant={tipAmount === amount ? "default" : "outline"}
                      onClick={() => setTipAmount(amount)}
                      className={`h-12 ${tipAmount === amount ? "bg-green-600 hover:bg-green-700" : "border-zinc-700"}`}
                    >
                      {amount === 0 ? "R$0" : `R$${amount}`}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Message (only for tips >= R$10) */}
              {tipAmount >= 10 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="space-y-2"
                >
                  <Label className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-yellow-500" />
                    Mensagem para o músico
                  </Label>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value.slice(0, 200))}
                    placeholder="Escreva uma mensagem..."
                    className="bg-zinc-950 border-zinc-800 resize-none"
                    rows={3}
                    data-testid="message-input"
                  />
                  <p className="text-xs text-zinc-500 text-right">{message.length}/200</p>
                </motion.div>
              )}

              {/* Priority Info */}
              {tipAmount > 0 && (
                <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                  <Sparkles className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="text-yellow-200 font-medium">Pedido com prioridade!</p>
                    <p className="text-yellow-200/70">
                      {tipAmount >= 10 && message ? 
                        "Seu pedido terá prioridade máxima com mensagem." :
                        "Seu pedido entrará na frente da fila."}
                    </p>
                  </div>
                </div>
              )}

              {/* Cycle Warning */}
              {!cycleInfo.can_request && tipAmount === 0 && (
                <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="text-red-200 font-medium">Limite atingido</p>
                    <p className="text-red-200/70">
                      Você já fez 2 pedidos neste ciclo. Envie uma gorjeta para fazer mais pedidos.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="ghost"
              onClick={() => setIsRequestDialogOpen(false)}
              className="text-zinc-400 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleRequest}
              disabled={loading || (!cycleInfo.can_request && tipAmount === 0)}
              className="bg-blue-600 hover:bg-blue-700 neon-blue w-full sm:w-auto h-12"
              data-testid="btn-confirm-request"
            >
              {loading ? "Enviando..." : tipAmount > 0 ? `Pagar R$${tipAmount.toFixed(2)}` : "Enviar Pedido"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog - Mobile optimized */}
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 max-w-md mx-4 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-500" />
              Pagamento PIX
            </DialogTitle>
          </DialogHeader>
          
          {paymentData && (
            <div className="space-y-5 py-4">
              {paymentStatus === "approved" ? (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-center py-8"
                >
                  <div className="w-20 h-20 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-10 h-10 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-green-400 mb-2">Pagamento Confirmado!</h3>
                  <p className="text-zinc-400">Seu pedido foi enviado para o músico.</p>
                </motion.div>
              ) : (
                <>
                  {/* QR Code */}
                  <div className="flex justify-center">
                    <div className="bg-white p-4 rounded-xl">
                      <QRCodeSVG
                        value={paymentData.pix_copy_paste || ""}
                        size={180}
                        level="H"
                      />
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="text-center">
                    <p className="text-zinc-400 text-sm">Valor a pagar</p>
                    <p className="text-3xl font-bold text-green-400 font-mono">
                      R$ {tipAmount.toFixed(2)}
                    </p>
                  </div>

                  {/* Copy Paste Code */}
                  <div className="space-y-2">
                    <Label className="text-zinc-400">PIX Copia e Cola</Label>
                    <div className="flex gap-2">
                      <Input
                        value={paymentData.pix_copy_paste || ""}
                        readOnly
                        className="bg-zinc-950 border-zinc-800 font-mono text-xs"
                      />
                      <Button
                        onClick={handleCopyPix}
                        className="bg-blue-600 hover:bg-blue-700 shrink-0 h-10 w-10"
                        data-testid="btn-copy-pix"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Simulate Payment Button (for testing) */}
                  <Button
                    onClick={simulatePayment}
                    className="w-full bg-green-600 hover:bg-green-700 h-12"
                    data-testid="btn-simulate-payment"
                  >
                    Simular Pagamento (Teste)
                  </Button>

                  <p className="text-xs text-zinc-500 text-center">
                    Após o pagamento, seu pedido será enviado automaticamente.
                  </p>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
