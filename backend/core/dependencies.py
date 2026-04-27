from fastapi import Depends, HTTPException, status, Cookie
from typing import Optional
from jose import JWTError
from core.security import decode_token
from core.database import get_db_dep
import pyodbc


def get_current_user(
    access_token: Optional[str] = Cookie(None),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="인증이 필요합니다",
    )
    if not access_token:
        raise credentials_exception
    try:
        payload = decode_token(access_token)
        if payload.get("type") != "access":
            raise credentials_exception
        user_id: str = payload.get("sub")
        if not user_id:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT u.user_id, u.emp_no, u.name, u.dept_id, u.dept_name,
               u.position_name, u.role, u.password_hash
        FROM vw_journal_users u
        WHERE u.user_id = ? AND u.is_active = 1
        """,
        user_id,
    )
    row = cursor.fetchone()
    if not row:
        raise credentials_exception

    return {
        "user_id": row[0],
        "emp_no": row[1],
        "name": row[2],
        "dept_id": row[3],
        "dept_name": row[4],
        "position_name": row[5],
        "role": row[6],
        "password_hash": row[7],
    }


def require_role(*roles: str):
    def checker(current_user: dict = Depends(get_current_user)):
        if current_user["role"] not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="권한이 없습니다",
            )
        return current_user
    return checker


def require_leader(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("part_leader", "team_leader", "admin"):
        raise HTTPException(status_code=403, detail="관리자 권한이 필요합니다")
    return current_user


def require_team_leader(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("team_leader", "admin"):
        raise HTTPException(status_code=403, detail="팀장 이상 권한이 필요합니다")
    return current_user


def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="관리자 권한이 필요합니다")
    return current_user
