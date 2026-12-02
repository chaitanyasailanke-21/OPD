from pydantic import BaseModel

class HourlyInflowResponse(BaseModel):
    hour: str
    arrivals: int
    admissions: int
    discharges: int

class ForecastPointResponse(BaseModel):
    timeHorizon: str
    predictedArrivals: int
    occupancyEstimatePct: int
    lowerConfidencePct: int
    upperConfidencePct: int
    icuPressureRisk: str
