"""
seed.py — database seed script.
Demo data removed. Run this to create tables only.
Populate data via the FastAPI endpoints or admin panel.
"""
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from app.database import Base, engine

def seed():
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("Tables created. No demo data seeded.")

if __name__ == "__main__":
    seed()