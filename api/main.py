from fastapi import FastAPI, status, HTTPException, APIRouter

from .router import health, predict
from . import schemas

app = FastAPI(
    title="SMS Spam Classifier API",
    description="Classifies SMS messages as spam or ham.",
    version="1.0.0",
)

app.include_router(health.router)
app.include_router(predict.router)


@app.get("/")
def root():
    return {"Message": "Welcome to the API"}
