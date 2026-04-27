from pydantic import BaseModel, model_validator
from datetime import date
from typing import Optional


class WorkBlockCreate(BaseModel):
    project_id: Optional[int] = None
    block_date: date
    start_slot: int  # 0-47 (0=00:00, 47=23:30)
    end_slot: int    # 1-48 (exclusive end)
    title: Optional[str] = None
    memo: Optional[str] = None

    @model_validator(mode="after")
    def validate_slots(self):
        if not (0 <= self.start_slot < 48):
            raise ValueError("start_slot must be 0-47")
        if not (1 <= self.end_slot <= 48):
            raise ValueError("end_slot must be 1-48")
        if self.start_slot >= self.end_slot:
            raise ValueError("start_slot must be less than end_slot")
        return self


class WorkBlockUpdate(BaseModel):
    project_id: Optional[int] = None
    start_slot: Optional[int] = None
    end_slot: Optional[int] = None
    title: Optional[str] = None
    memo: Optional[str] = None


class WorkBlockRead(BaseModel):
    id: int
    user_id: int
    user_name: Optional[str] = None
    project_id: Optional[int] = None
    project_name: Optional[str] = None
    project_color: Optional[str] = None
    block_date: date
    start_slot: int
    end_slot: int
    title: Optional[str] = None
    memo: Optional[str] = None
