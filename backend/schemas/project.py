from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class ProjectCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    team_id: Optional[int] = None
    color: str = "#6366f1"


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None
    status: Optional[str] = None


class ProjectRead(BaseModel):
    id: int
    name: str
    code: str
    description: Optional[str] = None
    team_id: Optional[int] = None
    color: str
    status: str
    created_by: int
    created_by_name: Optional[str] = None
    created_at: datetime
