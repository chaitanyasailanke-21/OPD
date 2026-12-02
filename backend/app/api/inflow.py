from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.inflow import HourlyInflow
from app.models.user import User
from app.schemas.inflow import HourlyInflowResponse, ForecastPointResponse

router = APIRouter(tags=["Inflow & Analytics"])

@router.get("/inflow", response_model=List[HourlyInflowResponse])
def get_inflow_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Doctor", "Bed Manager", "Admin")),
):
    inflows = db.query(HourlyInflow).order_by(HourlyInflow.id.asc()).all()
    return [
        HourlyInflowResponse(
            hour=i.hour,
            arrivals=i.arrivals,
            admissions=i.admissions,
            discharges=i.discharges
        )
        for i in inflows
    ]

@router.get("/forecast", response_model=List[ForecastPointResponse])
def get_inflow_forecast(
    current_user: User = Depends(require_role("Doctor", "Bed Manager", "Admin")),
):
    """
    Illustrative synthetic baseline forecast point estimation for hackathon demo.
    """
    return [
        ForecastPointResponse(
            timeHorizon="+12h",
            predictedArrivals=38,
            occupancyEstimatePct=82,
            lowerConfidencePct=77,
            upperConfidencePct=87,
            icuPressureRisk="Low"
        ),
        ForecastPointResponse(
            timeHorizon="+24h",
            predictedArrivals=74,
            occupancyEstimatePct=89,
            lowerConfidencePct=82,
            upperConfidencePct=95,
            icuPressureRisk="Moderate"
        ),
        ForecastPointResponse(
            timeHorizon="+48h",
            predictedArrivals=135,
            occupancyEstimatePct=94,
            lowerConfidencePct=86,
            upperConfidencePct=99,
            icuPressureRisk="High"
        ),
        ForecastPointResponse(
            timeHorizon="+72h",
            predictedArrivals=195,
            occupancyEstimatePct=97,
            lowerConfidencePct=90,
            upperConfidencePct=102,
            icuPressureRisk="Severe"
        )
    ]
