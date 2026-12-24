from fastapi import APIRouter, status, HTTPException, Depends
from typing import Annotated
from functools import lru_cache
from .. import schemas
from src.predict import load_pipeline, predict_message
from sklearn.pipeline import Pipeline

router = APIRouter(prefix="/predict", tags=["Predictions"])


@lru_cache
def get_model():
    try:
        return load_pipeline()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Model is Unavailable",
        ) from e


@router.post("")
def predict(sms: schemas.SpamRequest, model: Annotated[Pipeline, Depends(get_model)]):
    try:
        return predict_message(sms.text, model)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Prediction Failure",
        ) from e
