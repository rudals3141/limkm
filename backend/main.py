from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from core.config import get_settings
from routers import auth, users, journal, projects, okr, dashboard

settings = get_settings()

app = FastAPI(
    title="Work Journal API",
    version="1.0.0",
    description="업무일지 관리 시스템 API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(journal.router)
app.include_router(projects.router)
app.include_router(okr.router)
app.include_router(dashboard.router)


@app.get("/")
def root():
    return {"status": "ok", "service": "Work Journal API v1.0"}


@app.get("/health")
def health():
    return {"status": "healthy"}
