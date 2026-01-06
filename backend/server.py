from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Request, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import mercadopago
import qrcode
from io import BytesIO
import base64
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Mercado Pago SDK
MP_ACCESS_TOKEN = os.environ.get('MP_ACCESS_TOKEN', '')
MP_PUBLIC_KEY = os.environ.get('MP_PUBLIC_KEY', '')
PIX_KEY = os.environ.get('PIX_KEY', 'kmlsousal@gmail.com')

sdk = mercadopago.SDK(MP_ACCESS_TOKEN) if MP_ACCESS_TOKEN else None

# JWT Config for Musician (Admin)
JWT_SECRET = os.environ.get('JWT_SECRET', 'showtime-secret-key-2024')
JWT_ALGORITHM = "HS256"

# Admin credentials from environment
ADMIN_USERNAME = os.environ.get('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'showtime2024')

app = FastAPI(title="Show Time API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ================== MODELS ==================

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class SongBase(BaseModel):
    title: str
    artist: str
    category: str

class SongCreate(SongBase):
    pass

class Song(SongBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    request_count: int = 0
    executed_in_current: bool = False

class PresentationStatus(BaseModel):
    id: str
    status: str
    started_at: Optional[datetime] = None
    paused_at: Optional[datetime] = None
    total_pause_time: int = 0
    ended_at: Optional[datetime] = None

class RequestCreate(BaseModel):
    song_id: str
    tip_amount: float = 0
    message: Optional[str] = None

class SongRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    song_id: str
    song_title: str
    song_artist: str
    user_id: str
    user_name: str
    user_picture: Optional[str] = None
    tip_amount: float = 0
    message: Optional[str] = None
    status: str = "pending"
    payment_id: Optional[str] = None
    pix_qr_code: Optional[str] = None
    pix_copy_paste: Optional[str] = None
    priority: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    presentation_id: Optional[str] = None

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SessionData(BaseModel):
    session_id: str

# ================== AUTH - MUSICIAN (JWT) ==================

async def get_musician_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

@api_router.post("/auth/login", response_model=TokenResponse)
async def musician_login(request: LoginRequest):
    if request.username != ADMIN_USERNAME or request.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = jwt.encode({
        "sub": request.username,
        "role": "admin",
        "exp": datetime.now(timezone.utc) + timedelta(hours=24)
    }, JWT_SECRET, algorithm=JWT_ALGORITHM)
    
    return TokenResponse(access_token=token)

@api_router.get("/auth/me")
async def get_me(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security)):
    # Check for client session cookie first
    session_token = request.cookies.get("session_token")
    
    if session_token:
        session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            
            if expires_at > datetime.now(timezone.utc):
                user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
                if user:
                    if isinstance(user.get('created_at'), str):
                        user['created_at'] = datetime.fromisoformat(user['created_at'])
                    return user
    
    # Check for musician JWT token
    if credentials:
        try:
            payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
            return {"username": payload["sub"], "role": payload["role"]}
        except:
            pass
    
    raise HTTPException(status_code=401, detail="Not authenticated")

# ================== AUTH - CLIENT (Google OAuth) ==================

@api_router.post("/auth/client/session")
async def process_client_session(data: SessionData, response: Response):
    """Process session_id from Google OAuth and create session"""
    try:
        async with httpx.AsyncClient() as http_client:
            res = await http_client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": data.session_id}
            )
            
            if res.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = res.json()
            
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            
            existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
            
            if existing_user:
                user_id = existing_user["user_id"]
                await db.users.update_one(
                    {"email": user_data["email"]},
                    {"$set": {
                        "name": user_data["name"],
                        "picture": user_data.get("picture")
                    }}
                )
            else:
                await db.users.insert_one({
                    "user_id": user_id,
                    "email": user_data["email"],
                    "name": user_data["name"],
                    "picture": user_data.get("picture"),
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
            
            session_token = user_data.get("session_token", str(uuid.uuid4()))
            expires_at = datetime.now(timezone.utc) + timedelta(days=7)
            
            await db.user_sessions.delete_many({"user_id": user_id})
            await db.user_sessions.insert_one({
                "user_id": user_id,
                "session_token": session_token,
                "expires_at": expires_at.isoformat(),
                "created_at": datetime.now(timezone.utc).isoformat()
            })
            
            response.set_cookie(
                key="session_token",
                value=session_token,
                httponly=True,
                secure=True,
                samesite="none",
                path="/",
                max_age=7 * 24 * 60 * 60
            )
            
            user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
            if isinstance(user.get('created_at'), str):
                user['created_at'] = datetime.fromisoformat(user['created_at'])
            
            return user
            
    except httpx.RequestError as e:
        logger.error(f"Session processing error: {e}")
        raise HTTPException(status_code=500, detail="Failed to process session")

@api_router.post("/auth/client/logout")
async def client_logout(request: Request, response: Response):
    """Logout client and clear session"""
    session_token = request.cookies.get("session_token")
    
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/", secure=True, samesite="none")
    
    return {"message": "Logged out successfully"}

async def get_current_client(request: Request) -> Optional[dict]:
    """Get current client from session cookie"""
    session_token = request.cookies.get("session_token")
    
    if not session_token:
        return None
    
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    
    if not session:
        return None
    
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user

# ================== SONGS ==================

@api_router.post("/songs", response_model=Song)
async def create_song(song: SongCreate, user = Depends(get_musician_user)):
    song_obj = Song(**song.model_dump())
    doc = song_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.songs.insert_one(doc)
    return song_obj

@api_router.get("/songs", response_model=List[Song])
async def get_songs(category: Optional[str] = None):
    query = {}
    if category and category != "todas":
        query["category"] = category
    
    songs = await db.songs.find(query, {"_id": 0}).to_list(1000)
    for song in songs:
        if isinstance(song.get('created_at'), str):
            song['created_at'] = datetime.fromisoformat(song['created_at'])
    return songs

@api_router.get("/songs/{song_id}", response_model=Song)
async def get_song(song_id: str):
    song = await db.songs.find_one({"id": song_id}, {"_id": 0})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    if isinstance(song.get('created_at'), str):
        song['created_at'] = datetime.fromisoformat(song['created_at'])
    return song

@api_router.put("/songs/{song_id}", response_model=Song)
async def update_song(song_id: str, song: SongCreate, user = Depends(get_musician_user)):
    existing = await db.songs.find_one({"id": song_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Song not found")
    
    await db.songs.update_one({"id": song_id}, {"$set": song.model_dump()})
    updated = await db.songs.find_one({"id": song_id}, {"_id": 0})
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    return updated

@api_router.delete("/songs/{song_id}")
async def delete_song(song_id: str, user = Depends(get_musician_user)):
    result = await db.songs.delete_one({"id": song_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Song not found")
    return {"message": "Song deleted"}

# ================== PRESENTATION ==================

@api_router.get("/presentation/current")
async def get_current_presentation():
    presentation = await db.presentations.find_one(
        {"status": {"$in": ["active", "paused"]}},
        {"_id": 0}
    )
    if not presentation:
        return {"status": "idle", "id": None}
    
    for key in ['started_at', 'paused_at', 'ended_at']:
        if presentation.get(key) and isinstance(presentation[key], str):
            presentation[key] = datetime.fromisoformat(presentation[key])
    
    return presentation

@api_router.post("/presentation/start")
async def start_presentation(user = Depends(get_musician_user)):
    existing = await db.presentations.find_one({"status": {"$in": ["active", "paused"]}})
    if existing:
        raise HTTPException(status_code=400, detail="A presentation is already active")
    
    presentation_id = str(uuid.uuid4())
    presentation = {
        "id": presentation_id,
        "status": "active",
        "started_at": datetime.now(timezone.utc).isoformat(),
        "paused_at": None,
        "total_pause_time": 0,
        "ended_at": None
    }
    
    await db.presentations.insert_one(presentation)
    await db.songs.update_many({}, {"$set": {"request_count": 0, "executed_in_current": False}})
    await db.client_cycles.delete_many({})
    
    return {"message": "Presentation started", "presentation_id": presentation_id}

@api_router.post("/presentation/pause")
async def pause_presentation(user = Depends(get_musician_user)):
    presentation = await db.presentations.find_one({"status": "active"})
    if not presentation:
        raise HTTPException(status_code=400, detail="No active presentation")
    
    await db.presentations.update_one(
        {"id": presentation["id"]},
        {"$set": {"status": "paused", "paused_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Presentation paused"}

@api_router.post("/presentation/resume")
async def resume_presentation(user = Depends(get_musician_user)):
    presentation = await db.presentations.find_one({"status": "paused"})
    if not presentation:
        raise HTTPException(status_code=400, detail="No paused presentation")
    
    paused_at = datetime.fromisoformat(presentation["paused_at"]) if presentation.get("paused_at") else datetime.now(timezone.utc)
    pause_duration = (datetime.now(timezone.utc) - paused_at.replace(tzinfo=timezone.utc)).total_seconds()
    
    await db.presentations.update_one(
        {"id": presentation["id"]},
        {
            "$set": {"status": "active", "paused_at": None},
            "$inc": {"total_pause_time": int(pause_duration)}
        }
    )
    return {"message": "Presentation resumed"}

@api_router.post("/presentation/end")
async def end_presentation(user = Depends(get_musician_user)):
    presentation = await db.presentations.find_one({"status": {"$in": ["active", "paused"]}})
    if not presentation:
        raise HTTPException(status_code=400, detail="No active presentation")
    
    await db.presentations.update_one(
        {"id": presentation["id"]},
        {"$set": {"status": "ended", "ended_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Presentation ended"}

# ================== REQUESTS ==================

@api_router.get("/requests", response_model=List[SongRequest])
async def get_requests(status: Optional[str] = None, user = Depends(get_musician_user)):
    query = {}
    if status:
        query["status"] = status
    
    presentation = await db.presentations.find_one({"status": {"$in": ["active", "paused"]}})
    if presentation:
        query["presentation_id"] = presentation["id"]
    
    requests = await db.requests.find(query, {"_id": 0}).sort([
        ("priority", -1),
        ("created_at", 1)
    ]).to_list(1000)
    
    for req in requests:
        if isinstance(req.get('created_at'), str):
            req['created_at'] = datetime.fromisoformat(req['created_at'])
    
    return requests

@api_router.post("/requests")
async def create_request(request_data: RequestCreate, request: Request):
    presentation = await db.presentations.find_one({"status": {"$in": ["active", "paused"]}})
    if not presentation:
        raise HTTPException(status_code=400, detail="No active presentation")
    
    # Get current client
    client = await get_current_client(request)
    if not client:
        raise HTTPException(status_code=401, detail="Please login to make requests")
    
    user_id = client["user_id"]
    user_name = client["name"]
    user_picture = client.get("picture")
    
    song = await db.songs.find_one({"id": request_data.song_id}, {"_id": 0})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    # Check client cycle (20 minutes, max 2 requests)
    cycle = await db.client_cycles.find_one({"user_id": user_id})
    now = datetime.now(timezone.utc)
    
    if cycle:
        cycle_start = datetime.fromisoformat(cycle["cycle_start"]) if isinstance(cycle["cycle_start"], str) else cycle["cycle_start"]
        if cycle_start.tzinfo is None:
            cycle_start = cycle_start.replace(tzinfo=timezone.utc)
        if (now - cycle_start).total_seconds() > 1200:
            await db.client_cycles.update_one(
                {"user_id": user_id},
                {"$set": {"requests_in_cycle": 0, "cycle_start": now.isoformat()}}
            )
            cycle["requests_in_cycle"] = 0
        elif cycle["requests_in_cycle"] >= 2 and request_data.tip_amount == 0:
            raise HTTPException(status_code=400, detail="Limite de pedidos atingido. Aguarde o próximo ciclo ou envie uma gorjeta.")
    else:
        await db.client_cycles.insert_one({
            "user_id": user_id,
            "requests_in_cycle": 0,
            "cycle_start": now.isoformat()
        })
        cycle = {"requests_in_cycle": 0}
    
    # Check if song was requested too many times or already executed
    song_request_count = await db.requests.count_documents({
        "song_id": request_data.song_id,
        "presentation_id": presentation["id"],
        "status": {"$in": ["pending", "accepted", "paid"]}
    })
    
    if (song_request_count >= 2 or song.get("executed_in_current", False)) and request_data.tip_amount < 10:
        raise HTTPException(
            status_code=400,
            detail="Esta música já foi pedida mais de 2 vezes ou já foi tocada. Envie uma gorjeta de R$10+ para pedir."
        )
    
    # Calculate priority
    priority = 0
    if request_data.tip_amount > 0:
        priority = 1
    if request_data.tip_amount >= 10 and request_data.message:
        priority = 2
    
    # Validate message
    message = None
    if request_data.tip_amount >= 10 and request_data.message:
        message = request_data.message[:200]
    
    song_request = SongRequest(
        song_id=request_data.song_id,
        song_title=song["title"],
        song_artist=song["artist"],
        user_id=user_id,
        user_name=user_name,
        user_picture=user_picture,
        tip_amount=request_data.tip_amount,
        message=message,
        priority=priority,
        presentation_id=presentation["id"],
        status="pending" if request_data.tip_amount == 0 else "awaiting_payment"
    )
    
    doc = song_request.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    # Generate PIX if tip amount > 0
    if request_data.tip_amount > 0:
        pix_data = await generate_pix_payment(request_data.tip_amount, f"Gorjeta Show Time - {song['title']}", song_request.id)
        if pix_data:
            doc['payment_id'] = pix_data.get('payment_id')
            doc['pix_qr_code'] = pix_data.get('qr_code_base64')
            doc['pix_copy_paste'] = pix_data.get('copy_paste')
    
    await db.requests.insert_one(doc)
    await db.client_cycles.update_one(
        {"user_id": user_id},
        {"$inc": {"requests_in_cycle": 1}}
    )
    
    doc.pop('_id', None)
    return doc

@api_router.post("/requests/{request_id}/accept")
async def accept_request(request_id: str, user = Depends(get_musician_user)):
    req = await db.requests.find_one({"id": request_id})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    
    await db.requests.update_one({"id": request_id}, {"$set": {"status": "accepted"}})
    await db.songs.update_one({"id": req["song_id"]}, {"$set": {"executed_in_current": True}})
    
    return {"message": "Request accepted"}

@api_router.post("/requests/{request_id}/reject")
async def reject_request(request_id: str, user = Depends(get_musician_user)):
    result = await db.requests.update_one({"id": request_id}, {"$set": {"status": "rejected"}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Request not found")
    return {"message": "Request rejected"}

# ================== PIX PAYMENT ==================

async def generate_pix_payment(amount: float, description: str, request_id: str):
    if not sdk:
        logger.warning("Mercado Pago SDK not configured")
        pix_code = f"00020126580014BR.GOV.BCB.PIX0136{PIX_KEY}5204000053039865406{amount:.2f}5802BR5913SHOW TIME6008BRASILIA62070503***6304"
        
        qr = qrcode.QRCode(version=1, error_correction=qrcode.constants.ERROR_CORRECT_L, box_size=10, border=4)
        qr.add_data(pix_code)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        
        buffer = BytesIO()
        img.save(buffer, format='PNG')
        qr_base64 = base64.b64encode(buffer.getvalue()).decode()
        
        return {
            "payment_id": f"static_{request_id}",
            "qr_code_base64": qr_base64,
            "copy_paste": pix_code
        }
    
    try:
        payment_data = {
            "transaction_amount": float(amount),
            "description": description,
            "payment_method_id": "pix",
            "payer": {
                "email": "cliente@showtime.com"
            },
            "metadata": {
                "request_id": request_id
            }
        }
        
        result = sdk.payment().create(payment_data)
        
        if result["status"] in [200, 201]:
            response = result["response"]
            poi = response.get("point_of_interaction", {})
            transaction_data = poi.get("transaction_data", {})
            
            qr_code = transaction_data.get("qr_code", "")
            qr_code_base64 = transaction_data.get("qr_code_base64", "")
            
            if qr_code and not qr_code_base64:
                qr = qrcode.QRCode(version=1, error_correction=qrcode.constants.ERROR_CORRECT_L, box_size=10, border=4)
                qr.add_data(qr_code)
                qr.make(fit=True)
                img = qr.make_image(fill_color="black", back_color="white")
                
                buffer = BytesIO()
                img.save(buffer, format='PNG')
                qr_code_base64 = base64.b64encode(buffer.getvalue()).decode()
            
            return {
                "payment_id": str(response["id"]),
                "qr_code_base64": qr_code_base64,
                "copy_paste": qr_code
            }
        else:
            logger.error(f"Failed to create PIX payment: {result}")
            return None
            
    except Exception as e:
        logger.error(f"PIX payment error: {e}")
        return None

@api_router.get("/payment/{payment_id}/status")
async def check_payment_status(payment_id: str):
    if payment_id.startswith("static_"):
        return {"status": "pending", "payment_id": payment_id}
    
    if not sdk:
        return {"status": "unknown", "payment_id": payment_id}
    
    try:
        result = sdk.payment().get(payment_id)
        if result["status"] == 200:
            return {
                "status": result["response"]["status"],
                "payment_id": payment_id
            }
        return {"status": "unknown", "payment_id": payment_id}
    except Exception as e:
        logger.error(f"Payment status check error: {e}")
        return {"status": "error", "payment_id": payment_id}

@api_router.post("/webhook/mercadopago")
async def mercadopago_webhook(request: Request):
    try:
        body = await request.json()
        logger.info(f"Webhook received: {body}")
        
        if body.get("type") == "payment":
            payment_id = body.get("data", {}).get("id")
            if payment_id and sdk:
                result = sdk.payment().get(str(payment_id))
                if result["status"] == 200:
                    payment_info = result["response"]
                    if payment_info["status"] == "approved":
                        request_id = payment_info.get("metadata", {}).get("request_id")
                        if request_id:
                            await db.requests.update_one(
                                {"id": request_id},
                                {"$set": {"status": "paid"}}
                            )
                            logger.info(f"Payment approved for request {request_id}")
        
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"status": "error"}

@api_router.post("/payment/{payment_id}/simulate-approval")
async def simulate_payment_approval(payment_id: str):
    """Simulate payment approval for testing"""
    req = await db.requests.find_one({"payment_id": payment_id})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    
    await db.requests.update_one(
        {"payment_id": payment_id},
        {"$set": {"status": "paid"}}
    )
    return {"message": "Payment simulated as approved", "request_id": req["id"]}

# ================== CLIENT ==================

@api_router.get("/client/cycle")
async def get_client_cycle(request: Request):
    client = await get_current_client(request)
    if not client:
        return {
            "requests_in_cycle": 0,
            "cycle_start": datetime.now(timezone.utc).isoformat(),
            "time_remaining": 1200,
            "can_request": False,
            "logged_in": False
        }
    
    user_id = client["user_id"]
    cycle = await db.client_cycles.find_one({"user_id": user_id}, {"_id": 0})
    now = datetime.now(timezone.utc)
    
    if not cycle:
        return {
            "requests_in_cycle": 0,
            "cycle_start": now.isoformat(),
            "time_remaining": 1200,
            "can_request": True,
            "logged_in": True
        }
    
    cycle_start = datetime.fromisoformat(cycle["cycle_start"]) if isinstance(cycle["cycle_start"], str) else cycle["cycle_start"]
    if cycle_start.tzinfo is None:
        cycle_start = cycle_start.replace(tzinfo=timezone.utc)
    elapsed = (now - cycle_start).total_seconds()
    
    if elapsed > 1200:
        return {
            "requests_in_cycle": 0,
            "cycle_start": now.isoformat(),
            "time_remaining": 1200,
            "can_request": True,
            "logged_in": True
        }
    
    return {
        "requests_in_cycle": cycle["requests_in_cycle"],
        "cycle_start": cycle["cycle_start"],
        "time_remaining": max(0, 1200 - elapsed),
        "can_request": cycle["requests_in_cycle"] < 2,
        "logged_in": True
    }

@api_router.get("/")
async def root():
    return {"message": "Show Time API", "version": "1.0.0"}

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
