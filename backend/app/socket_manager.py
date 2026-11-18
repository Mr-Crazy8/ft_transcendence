import socketio

sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins=["https://localhost:5173"],)




