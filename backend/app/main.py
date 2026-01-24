from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import FRONTEND_URL
from app.routers import simulate, chat, netlist, compile, firmware, breadboard

app = FastAPI(title="Fuse API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(simulate.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")
app.include_router(netlist.router, prefix="/api/v1")
app.include_router(compile.router, prefix="/api/v1")
app.include_router(firmware.router, prefix="/api/v1")
app.include_router(breadboard.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
