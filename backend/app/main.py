from contextlib import asynccontextmanager
import os
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from app.config import settings
from app.database import engine, Base
import app.models  # Ensure all models are registered before create_all
from app.api.api import api_router
from app.api.emergency import start_background_tasks


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all DB tables on startup (idempotent; safe for SQLite)
    Base.metadata.create_all(bind=engine)

    # Background tasks (ambulance simulation + location privacy purge)
    # are skipped during pytest runs to avoid asyncio task-creation issues
    # with the synchronous TestClient.
    if not os.environ.get("PYTEST_CURRENT_TEST"):
        await start_background_tasks()

    yield
    # (shutdown logic goes here if needed in future)


app = FastAPI(
    title=settings.APP_NAME,
    description="Backend REST API for Government Hospital Institute of Medical Sciences & Hospital operational coordination system (Demo).",
    version="1.0.0-demo",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configure CORS restricted to frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Custom Validation Exception Handler
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "success": False,
            "error": "Validation Error",
            "details": exc.errors(),
            "message": "The submitted payload contains missing or invalid fields."
        }
    )


# Generic Exception Handler
@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "success": False,
            "error": "Internal Server Error",
            "message": str(exc) if settings.DEBUG else "An unexpected error occurred."
        }
    )


# Include API Router
app.include_router(api_router)


@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "status": "online",
        "docs": "/docs",
        "health": "/api/health",
        "disclaimer": "SYNTHETIC DEMO SYSTEM ONLY — NOT FOR REAL CLINICAL USE"
    }
