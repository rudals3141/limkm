from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List


class KeyResultCreate(BaseModel):
    title: str
    target_value: Optional[float] = None
    unit: Optional[str] = None
    due_date: Optional[date] = None


class KeyResultUpdate(BaseModel):
    title: Optional[str] = None
    target_value: Optional[float] = None
    current_value: Optional[float] = None
    unit: Optional[str] = None
    due_date: Optional[date] = None
    status: Optional[str] = None


class KeyResultRead(BaseModel):
    id: int
    objective_id: int
    title: str
    target_value: Optional[float] = None
    current_value: Optional[float] = None
    unit: Optional[str] = None
    due_date: Optional[date] = None
    status: str
    progress: Optional[float] = None  # calculated


class ObjectiveCreate(BaseModel):
    title: str
    description: Optional[str] = None
    quarter: str  # '2025Q1'
    owner_user_id: Optional[int] = None
    owner_team_id: Optional[int] = None
    parent_id: Optional[int] = None
    project_id: Optional[int] = None
    key_results: Optional[List[KeyResultCreate]] = []


class ObjectiveUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    project_id: Optional[int] = None
    status: Optional[str] = None


class ObjectiveRead(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    quarter: str
    owner_user_id: Optional[int] = None
    owner_user_name: Optional[str] = None
    owner_team_id: Optional[int] = None
    owner_team_name: Optional[str] = None
    parent_id: Optional[int] = None
    project_id: Optional[int] = None
    project_name: Optional[str] = None
    status: str
    created_by: int
    created_at: datetime
    key_results: List[KeyResultRead] = []
    children: List["ObjectiveRead"] = []
