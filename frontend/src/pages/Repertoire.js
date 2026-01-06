import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit2, Trash2, Music, ArrowLeft, Search, Save, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { ScrollArea } from "../components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import Logo from "../components/Logo";
import Footer from "../components/Footer";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CATEGORIES = [
  { value: "nacional", label: "Nacionais" },
  { value: "internacional", label: "Internacionais" },
  { value: "melhor_versao", label: "Melhores Versões" }
];

export default function Repertoire() {
  const [songs, setSongs] = useState([]);
  const [filteredSongs, setFilteredSongs] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("todas");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSong, setEditingSong] = useState(null);
  const [formData, setFormData] = useState({ title: "", artist: "", category: "nacional" });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const fetchSongs = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/songs`);
      setSongs(res.data);
    } catch (error) {
      toast.error("Erro ao carregar músicas");
    }
  }, []);

  useEffect(() => {
    fetchSongs();
  }, [fetchSongs]);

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

  const openAddDialog = () => {
    setEditingSong(null);
    setFormData({ title: "", artist: "", category: "nacional" });
    setIsDialogOpen(true);
  };

  const openEditDialog = (song) => {
    setEditingSong(song);
    setFormData({ title: song.title, artist: song.artist, category: song.category });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.title.trim() || !formData.artist.trim()) {
      toast.error("Preencha todos os campos");
      return;
    }

    setLoading(true);
    try {
      if (editingSong) {
        await axios.put(`${API}/songs/${editingSong.id}`, formData);
        toast.success("Música atualizada!");
      } else {
        await axios.post(`${API}/songs`, formData);
        toast.success("Música adicionada!");
      }
      setIsDialogOpen(false);
      fetchSongs();
    } catch (error) {
      toast.error("Erro ao salvar música");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (songId) => {
    if (!window.confirm("Tem certeza que deseja excluir esta música?")) return;
    
    try {
      await axios.delete(`${API}/songs/${songId}`);
      toast.success("Música excluída!");
      fetchSongs();
    } catch (error) {
      toast.error("Erro ao excluir música");
    }
  };

  const getCategoryLabel = (value) => {
    return CATEGORIES.find(c => c.value === value)?.label || value;
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case "nacional": return "bg-green-600";
      case "internacional": return "bg-blue-600";
      case "melhor_versao": return "bg-purple-600";
      default: return "bg-zinc-600";
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-800 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <Logo size="small" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="text-zinc-400 hover:text-white"
            data-testid="nav-back"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar ao Dashboard
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-6">
        <Card className="bg-zinc-900/50 border-zinc-800 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Music className="w-6 h-6 text-purple-500" />
              Gerenciar Repertório
            </CardTitle>
            <Button
              onClick={openAddDialog}
              className="bg-blue-600 hover:bg-blue-700 neon-blue btn-press"
              data-testid="btn-add-song"
            >
              <Plus className="w-4 h-4 mr-2" />
              Adicionar Música
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search and Filter */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <Input
                  placeholder="Buscar músicas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 bg-zinc-950 border-zinc-800"
                  data-testid="search-songs"
                />
              </div>
            </div>

            {/* Category Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="bg-zinc-900 border border-zinc-800">
                <TabsTrigger value="todas" className="data-[state=active]:bg-zinc-800">
                  Todas ({songs.length})
                </TabsTrigger>
                <TabsTrigger value="nacional" className="data-[state=active]:bg-green-600/20">
                  Nacionais
                </TabsTrigger>
                <TabsTrigger value="internacional" className="data-[state=active]:bg-blue-600/20">
                  Internacionais
                </TabsTrigger>
                <TabsTrigger value="melhor_versao" className="data-[state=active]:bg-purple-600/20">
                  Melhores Versões
                </TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="mt-4">
                <ScrollArea className="h-[500px]">
                  <AnimatePresence>
                    {filteredSongs.length === 0 ? (
                      <div className="text-center py-12 text-zinc-500">
                        <Music className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>Nenhuma música encontrada</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {filteredSongs.map((song, index) => (
                          <motion.div
                            key={song.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ delay: index * 0.03 }}
                            className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50 card-hover group"
                            data-testid={`song-item-${song.id}`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <Badge className={`${getCategoryColor(song.category)} text-xs mb-2`}>
                                  {getCategoryLabel(song.category)}
                                </Badge>
                                <h4 className="font-semibold text-white truncate">{song.title}</h4>
                                <p className="text-sm text-zinc-400 truncate">{song.artist}</p>
                              </div>
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => openEditDialog(song)}
                                  className="h-8 w-8 text-zinc-400 hover:text-blue-400"
                                  data-testid={`btn-edit-${song.id}`}
                                >
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleDelete(song.id)}
                                  className="h-8 w-8 text-zinc-400 hover:text-red-400"
                                  data-testid={`btn-delete-${song.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </AnimatePresence>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Music className="w-5 h-5 text-blue-500" />
              {editingSong ? "Editar Música" : "Adicionar Música"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Título da Música</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Ex: Evidências"
                className="bg-zinc-950 border-zinc-800"
                data-testid="input-song-title"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="artist">Artista</Label>
              <Input
                id="artist"
                value={formData.artist}
                onChange={(e) => setFormData({ ...formData, artist: e.target.value })}
                placeholder="Ex: Chitãozinho & Xororó"
                className="bg-zinc-950 border-zinc-800"
                data-testid="input-song-artist"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select 
                value={formData.category} 
                onValueChange={(value) => setFormData({ ...formData, category: value })}
              >
                <SelectTrigger className="bg-zinc-950 border-zinc-800" data-testid="select-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setIsDialogOpen(false)}
              className="text-zinc-400"
            >
              <X className="w-4 h-4 mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="btn-save-song"
            >
              <Save className="w-4 h-4 mr-2" />
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
