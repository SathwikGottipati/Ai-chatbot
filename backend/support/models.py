from typing import Literal

from pydantic import BaseModel, Field


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class TicketDraft(BaseModel):
    summary: str = Field(min_length=5, max_length=160)
    description: str = Field(min_length=10, max_length=8000)
    category: Literal["Account", "Billing", "Integrations", "General"] = "General"
    priority: Literal["Low", "Medium", "High"] = "Medium"


class CreateTicket(TicketDraft):
    request_id: str = Field(pattern=r"^[a-zA-Z0-9-]{16,64}$")
    confirmed: Literal[True]


class Feedback(BaseModel):
    answer_id: str
    solved: bool
