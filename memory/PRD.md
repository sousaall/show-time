# Show Time - Product Requirements Document

## Visão Geral
**Nome:** Show Time  
**Tipo:** Aplicativo de Cardápio Musical para Apresentações ao Vivo  
**Data de Criação:** Janeiro 2026  
**Última Atualização:** Janeiro 2026

## Problema Original
Aplicativo web completo para músicos gerenciarem apresentações ao vivo, permitindo que o público faça pedidos de músicas com sistema de gorjetas via PIX (Mercado Pago).

## User Personas

### 1. Músico (Admin)
- **Necessidades:** Controlar apresentação, gerenciar repertório, visualizar fila de pedidos
- **Fluxo:** Login → Dashboard → Iniciar Show → Gerenciar Pedidos
- **Autenticação:** Login fixo (admin/showtime2024)

### 2. Cliente (Público)
- **Necessidades:** Navegar catálogo, fazer pedidos de músicas, enviar gorjetas
- **Fluxo:** Login Google → Buscar Música → Fazer Pedido → Pagar PIX (opcional)
- **Autenticação:** Google OAuth (via Emergent Auth)

## Requisitos Core

### Perfil Músico
- [x] Login fixo (admin/showtime2024)
- [x] Iniciar/Pausar/Retomar/Finalizar apresentação
- [x] Timer de apresentação com contagem de pausas
- [x] CRUD de músicas
- [x] 4 categorias: Todas, Nacionais, Internacionais, Melhores Versões
- [x] Fila de pedidos com prioridade (PIX+msg > PIX > sem PIX)
- [x] Aceitar/Recusar pedidos
- [x] Ver nome do cliente em cada pedido

### Perfil Cliente
- [x] **Login com Google OAuth**
- [x] Catálogo de músicas responsivo
- [x] Busca por título/artista
- [x] Filtro por categoria
- [x] Timer cíclico de 20 minutos (máx 2 pedidos por ciclo)
- [x] Sistema de gorjetas via PIX
- [x] QR Code PIX + Copia e Cola
- [x] Mensagens para gorjetas >= R$10
- [x] **Perfil do usuário no menu**

### Mobile
- [x] Design responsivo otimizado para celular
- [x] Touch-friendly (mínimo 44px para botões)
- [x] Safe area insets para notch
- [x] Scroll suave
- [x] Input sem zoom no iOS

### Integração
- [x] Mercado Pago PIX
- [x] QR Code gerado automaticamente
- [x] Google OAuth (Emergent Auth)
- [x] MongoDB (pronto para Atlas)

## Arquitetura

### Backend (FastAPI)
- **Endpoints Auth:**
  - `/api/auth/login` - Login músico (JWT)
  - `/api/auth/client/session` - Processa Google OAuth
  - `/api/auth/client/logout` - Logout cliente
  - `/api/auth/me` - Verifica autenticação
- **Endpoints App:**
  - `/api/songs` - CRUD músicas
  - `/api/presentation/*` - Controle de apresentação
  - `/api/requests` - Gerenciamento de pedidos
  - `/api/client/cycle` - Info do ciclo do cliente
  - `/api/payment/*` - Integração PIX

### Frontend (React)
- **Páginas:**
  - `/` - Catálogo do Cliente
  - `/login` - Login do Músico
  - `/dashboard` - Dashboard do Músico
  - `/repertoire` - Gerenciamento de Repertório

### Banco de Dados (MongoDB)
- Collections: users, user_sessions, songs, presentations, requests, client_cycles

## O que foi Implementado

### v1.0 - Janeiro 2026
- Sistema completo de autenticação (JWT + Google OAuth)
- Dashboard do músico com controles de apresentação
- Timer em tempo real com contagem de pausas
- Gerenciamento completo de repertório
- Sistema de pedidos com prioridade
- Integração Mercado Pago PIX
- Design escuro premium "Stage Mode"

### v1.1 - Janeiro 2026
- **Login Google para clientes**
- **Design mobile-first otimizado**
- **Menu de perfil do usuário**
- **Guia de publicação MongoDB Atlas**

## Guia de Publicação

Ver arquivo `/app/GUIA_PUBLICACAO.md` para instruções completas de:
- Configuração MongoDB Atlas
- Variáveis de ambiente
- Webhook Mercado Pago
- Deploy (Vercel, Railway, etc.)

## Backlog

### P0 (Crítico)
- Nenhum item pendente

### P1 (Alta Prioridade)
- Notificações push para novos pedidos
- Histórico de apresentações

### P2 (Média Prioridade)
- Dashboard com estatísticas
- Exportar dados de apresentações
- Múltiplos músicos/contas

## Credenciais
- **Músico:** admin / showtime2024
- **Mercado Pago:** Configurado via variáveis de ambiente
- **PIX Key:** kmlsousal@gmail.com
- **Google OAuth:** Via Emergent Auth (automático)

## Links
- Instagram: https://instagram.com/sousasinger
