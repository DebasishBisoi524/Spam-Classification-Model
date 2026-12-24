from pydantic import BaseModel, ConfigDict, Field
from typing import Literal


class SpamRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    text: str = Field(min_length=1, max_length=5000)


class SpamResponse(BaseModel):
    prediction: Literal["spam", "ham"]
    spam_probability: str
