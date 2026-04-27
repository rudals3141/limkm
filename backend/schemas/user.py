from pydantic import BaseModel, field_validator


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("비밀번호는 8자 이상이어야 합니다")
        return v


class UserRead(BaseModel):
    user_id: int
    emp_no: str
    name: str
    dept_id: int | None
    dept_name: str | None
    position_name: str | None
    role: str


class UserRoleUpdate(BaseModel):
    user_id: int
    role: str
