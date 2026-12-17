import logging
import socketio
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from sqlalchemy.exc import SQLAlchemyError
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from rate_limit import limiter
from socket_manager import sio
from modules.chat import socket_handlers  # noqa: F401  (registers the Socket.IO event handlers)
from modules.chat.router import router as chat_router
from modules.auth.router import router as auth, UPLOAD_DIR
from modules.posts.router import router as posts
from modules.search.router import router as search_router
from modules.interview.router import router as interview_router
from modules.friends.router import router as friends_router
from modules.public_api.router import keys_router, public_router
from fastapi.staticfiles import StaticFiles


app = FastAPI(
    title="Verity API",
    description=(
        "Verity Public API: read and publish posts under `/api/v1/*`. Send your key in the "
        "`X-API-Key` header; create keys in Settings → API Keys."
    ),
    version="1.0.0",
)
logger = logging.getLogger(__name__)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("Unhandled database error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Database error"})

# /docs documents only the Public API. The other routers serve the web app itself (they need a
# signed-in session, not an API key), so they are left out of the schema; they still work.
for internal_router in (auth, posts, chat_router, search_router, interview_router, friends_router, keys_router):
    app.include_router(internal_router, include_in_schema=False)
app.include_router(public_router)


DEFAULT_AVATAR_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">'
    '<rect width="128" height="128" rx="64" fill="#1E202B"/>'
    '<circle cx="64" cy="48" r="22" fill="#6366F1" fill-opacity="0.35" stroke="#818CF8" stroke-width="3"/>'
    '<path d="M26 108C26 87.0132 43.0132 70 64 70C84.9868 70 102 87.0132 102 108" '
    'fill="#6366F1" fill-opacity="0.28" stroke="#818CF8" stroke-width="3" stroke-linecap="round"/>'
    '</svg>'
)


@app.get("/uploads/avatars/{filename}", include_in_schema=False)
def get_avatar_file(filename: str):
    avatars_dir = (UPLOAD_DIR / "avatars").resolve()
    target = (avatars_dir / filename).resolve()
    if target.parent == avatars_dir and target.is_file():
        return FileResponse(target)
    return Response(content=DEFAULT_AVATAR_SVG, media_type="image/svg+xml")


app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
                                                                             
socket_app = socketio.ASGIApp(sio, app, socketio_path="/sockets")
