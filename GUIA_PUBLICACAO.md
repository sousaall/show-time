# Show Time - Guia de Publicação e Integração MongoDB

## 📋 Pré-requisitos

- Conta no MongoDB Atlas (gratuita)
- Conta no Mercado Pago (com credenciais de produção)
- Servidor/Plataforma para deploy (Vercel, Railway, etc.)

---

## 🗄️ Passo 1: Criar Conta no MongoDB Atlas

1. Acesse [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Clique em "Try Free" e crie sua conta
3. Escolha o plano gratuito "M0 Sandbox"

---

## 🏗️ Passo 2: Criar Cluster

1. Após login, clique em **"Build a Database"**
2. Selecione **"M0 FREE"** (gratuito)
3. Escolha a região mais próxima (ex: São Paulo - sa-east-1)
4. Dê um nome ao cluster (ex: "showtime-cluster")
5. Clique em **"Create"**

---

## 👤 Passo 3: Criar Usuário do Banco

1. Vá em **"Database Access"** no menu lateral
2. Clique em **"Add New Database User"**
3. Preencha:
   - **Username:** `showtime_admin`
   - **Password:** (gere uma senha segura)
   - **Role:** `Atlas Admin` ou `Read and write to any database`
4. Clique em **"Add User"**

⚠️ **GUARDE A SENHA!** Você vai precisar dela.

---

## 🌐 Passo 4: Configurar Acesso de Rede

1. Vá em **"Network Access"** no menu lateral
2. Clique em **"Add IP Address"**
3. Para desenvolvimento, clique em **"Allow Access from Anywhere"** (0.0.0.0/0)
4. Para produção, adicione apenas os IPs do seu servidor

---

## 🔗 Passo 5: Obter String de Conexão

1. Volte para **"Database"** e clique em **"Connect"** no seu cluster
2. Escolha **"Connect your application"**
3. Selecione **Driver: Python** e **Version: 3.6 or later**
4. Copie a connection string. Ela será algo como:

```
mongodb+srv://showtime_admin:<password>@showtime-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority
```

5. Substitua `<password>` pela senha que você criou

---

## ⚙️ Passo 6: Configurar Variáveis de Ambiente

### Backend (.env)

Crie/edite o arquivo `/app/backend/.env`:

```env
# MongoDB Atlas
MONGO_URL="mongodb+srv://showtime_admin:SUA_SENHA@showtime-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority"
DB_NAME="showtime"

# Mercado Pago (Produção)
MP_ACCESS_TOKEN="APP_USR-seu-access-token-de-producao"
MP_PUBLIC_KEY="APP_USR-seu-public-key"
PIX_KEY="kmlsousal@gmail.com"

# Segurança
JWT_SECRET="sua-chave-secreta-muito-segura-e-longa"
CORS_ORIGINS="https://seu-dominio.com,https://www.seu-dominio.com"
```

### Frontend (.env)

Crie/edite o arquivo `/app/frontend/.env`:

```env
REACT_APP_BACKEND_URL=https://api.seu-dominio.com
```

---

## 📊 Passo 7: Estrutura das Collections

O app criará automaticamente as seguintes collections:

### `users` - Usuários (clientes)
```json
{
  "user_id": "user_abc123def456",
  "email": "cliente@email.com",
  "name": "Nome do Cliente",
  "picture": "https://...",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### `user_sessions` - Sessões de login
```json
{
  "user_id": "user_abc123def456",
  "session_token": "token...",
  "expires_at": "2024-01-08T00:00:00Z",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### `songs` - Músicas do repertório
```json
{
  "id": "uuid",
  "title": "Nome da Música",
  "artist": "Nome do Artista",
  "category": "nacional|internacional|melhor_versao",
  "request_count": 0,
  "executed_in_current": false,
  "created_at": "2024-01-01T00:00:00Z"
}
```

### `presentations` - Apresentações
```json
{
  "id": "uuid",
  "status": "idle|active|paused|ended",
  "started_at": "2024-01-01T20:00:00Z",
  "paused_at": null,
  "total_pause_time": 0,
  "ended_at": null
}
```

### `requests` - Pedidos de músicas
```json
{
  "id": "uuid",
  "song_id": "uuid",
  "song_title": "Nome da Música",
  "song_artist": "Artista",
  "user_id": "user_abc123",
  "user_name": "Nome do Cliente",
  "user_picture": "https://...",
  "tip_amount": 20.00,
  "message": "Mensagem opcional",
  "status": "pending|paid|accepted|rejected",
  "priority": 0|1|2,
  "payment_id": "id_mercadopago",
  "pix_qr_code": "base64...",
  "pix_copy_paste": "codigo_pix",
  "presentation_id": "uuid",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### `client_cycles` - Ciclos de pedidos (20 min)
```json
{
  "user_id": "user_abc123",
  "requests_in_cycle": 1,
  "cycle_start": "2024-01-01T20:00:00Z"
}
```

---

## 🔐 Passo 8: Webhook Mercado Pago (Produção)

Para receber confirmações de pagamento em produção:

1. Acesse [https://www.mercadopago.com.br/developers/panel/app](https://www.mercadopago.com.br/developers/panel/app)
2. Selecione sua aplicação
3. Vá em **"Webhooks"** ou **"Notificações IPN"**
4. Configure a URL: `https://api.seu-dominio.com/api/webhook/mercadopago`
5. Selecione eventos: **Payments**

---

## 🚀 Passo 9: Deploy

### Opção A: Vercel (Frontend) + Railway (Backend)

**Frontend (Vercel):**
1. Conecte seu repositório GitHub
2. Configure as variáveis de ambiente
3. Deploy automático

**Backend (Railway):**
1. Conecte seu repositório
2. Configure as variáveis de ambiente
3. Deploy automático

### Opção B: Plataforma única (Railway, Render, etc.)

Configure ambos frontend e backend na mesma plataforma.

---

## ✅ Checklist de Produção

- [ ] MongoDB Atlas configurado com IP de produção
- [ ] Credenciais Mercado Pago de PRODUÇÃO (não sandbox)
- [ ] Webhook Mercado Pago configurado
- [ ] CORS configurado para domínio de produção
- [ ] JWT_SECRET único e seguro
- [ ] HTTPS habilitado
- [ ] Variáveis de ambiente configuradas
- [ ] Backup automático no MongoDB Atlas

---

## 🔧 Comandos Úteis

### Testar conexão MongoDB local:
```bash
mongosh "sua_connection_string"
```

### Ver collections:
```javascript
use showtime
show collections
```

### Ver usuários:
```javascript
db.users.find().pretty()
```

### Ver músicas:
```javascript
db.songs.find().pretty()
```

---

## 📞 Suporte

- **MongoDB Atlas:** [https://docs.atlas.mongodb.com](https://docs.atlas.mongodb.com)
- **Mercado Pago:** [https://www.mercadopago.com.br/developers](https://www.mercadopago.com.br/developers)

---

**Show Time © 2024** | Instagram: [@sousasinger](https://instagram.com/sousasinger)
