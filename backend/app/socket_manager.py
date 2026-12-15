import socketio
from l_env import CORS_ORIGINS

_cors_origins = [origin.strip() for origin in CORS_ORIGINS.split(",") if origin.strip()]
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins=_cors_origins)




