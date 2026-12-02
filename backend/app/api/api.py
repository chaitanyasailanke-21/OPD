from fastapi import APIRouter
from app.api.auth import router as auth_router
from app.api.health import router as health_router
from app.api.patients import router as patients_router
from app.api.beds import router as beds_router
from app.api.queues import router as queues_router
from app.api.labs import router as labs_router
from app.api.transfers import router as transfers_router
from app.api.alerts import router as alerts_router
from app.api.audit import router as audit_router
from app.api.inflow import router as inflow_router
from app.api.emergency import router as emergency_router
from app.api.diagnostic import router as diagnostic_router

api_router = APIRouter(prefix="/api")

api_router.include_router(auth_router)
api_router.include_router(health_router)
api_router.include_router(patients_router)
api_router.include_router(beds_router)
api_router.include_router(queues_router)
api_router.include_router(labs_router)
api_router.include_router(transfers_router)
api_router.include_router(alerts_router)
api_router.include_router(audit_router)
api_router.include_router(inflow_router)
api_router.include_router(emergency_router)
api_router.include_router(diagnostic_router)
