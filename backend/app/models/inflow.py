from sqlalchemy import Column, Integer, String
from app.database import Base

class HourlyInflow(Base):
    __tablename__ = "hourly_inflows"

    id = Column(Integer, primary_key=True, autoincrement=True)
    hour = Column(String(32), unique=True, index=True, nullable=False) # e.g. "00:00", "01:00"
    arrivals = Column(Integer, default=0, nullable=False)
    admissions = Column(Integer, default=0, nullable=False)
    discharges = Column(Integer, default=0, nullable=False)
