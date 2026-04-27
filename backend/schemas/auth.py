from pydantic import BaseModel


class LoginRequest(BaseModel):
    emp_no: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserInfo(BaseModel):
    user_id: int
    emp_no: str
    name: str
    dept_id: int | None
    dept_name: str | None
    position_name: str | None
    role: str
