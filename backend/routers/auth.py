from fastapi import APIRouter, Depends, HTTPException, Response, Cookie, Request
from datetime import datetime, timezone, timedelta
from typing import Optional
import pyodbc
import secrets

from core.database import get_db_dep
from core.security import verify_password, create_access_token, create_refresh_token, decode_token, hash_password
from core.config import get_settings
from core.dependencies import get_current_user
from schemas.auth import LoginRequest, TokenResponse, UserInfo

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


@router.post("/login")
def login(req: LoginRequest, response: Response, conn: pyodbc.Connection = Depends(get_db_dep)):
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT u.user_id, u.emp_no, u.name, u.dept_id, u.dept_name,
               u.position_name, u.role, u.password_hash, u.is_active
        FROM vw_journal_users u
        WHERE u.emp_no = ?
        """,
        req.emp_no,
    )
    row = cursor.fetchone()

    if not row:
        raise HTTPException(status_code=401, detail="사번 또는 비밀번호가 올바르지 않습니다")

    user_id, emp_no, name, dept_id, dept_name, position_name, role, password_hash, is_active = row

    if not is_active:
        raise HTTPException(status_code=401, detail="비활성화된 계정입니다")

    if not password_hash:
        raise HTTPException(status_code=401, detail="초기 비밀번호가 설정되지 않았습니다. 관리자에게 문의하세요")

    if not verify_password(req.password, password_hash):
        raise HTTPException(status_code=401, detail="사번 또는 비밀번호가 올바르지 않습니다")

    access_token = create_access_token({"sub": str(user_id)})
    refresh_token = create_refresh_token({"sub": str(user_id)})

    # Save refresh token
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    cursor.execute(
        """
        INSERT INTO user_sessions (user_id, refresh_token, expires_at)
        VALUES (?, ?, ?)
        """,
        user_id, refresh_token, expires_at,
    )

    # Set cookies
    cookie_opts = dict(httponly=True, samesite="lax", secure=False)
    response.set_cookie("access_token", access_token, max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, **cookie_opts)
    response.set_cookie("refresh_token", refresh_token, max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400, **cookie_opts)

    return {
        "user": {
            "user_id": user_id,
            "emp_no": emp_no,
            "name": name,
            "dept_id": dept_id,
            "dept_name": dept_name,
            "position_name": position_name,
            "role": role,
        }
    }


@router.post("/refresh")
def refresh(
    response: Response,
    refresh_token: Optional[str] = Cookie(None),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    if not refresh_token:
        raise HTTPException(status_code=401, detail="리프레시 토큰이 없습니다")

    try:
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="유효하지 않은 토큰입니다")
        user_id = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="만료되거나 유효하지 않은 토큰입니다")

    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id FROM user_sessions
        WHERE refresh_token = ? AND revoked = 0 AND expires_at > GETUTCDATE()
        """,
        refresh_token,
    )
    session = cursor.fetchone()
    if not session:
        raise HTTPException(status_code=401, detail="세션이 만료되었습니다")

    new_access_token = create_access_token({"sub": user_id})
    response.set_cookie(
        "access_token", new_access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True, samesite="lax", secure=False,
    )
    return {"ok": True}


@router.post("/logout")
def logout(
    response: Response,
    refresh_token: Optional[str] = Cookie(None),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    if refresh_token:
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE user_sessions SET revoked = 1 WHERE refresh_token = ?",
            refresh_token,
        )
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    return {"ok": True}


@router.get("/me", response_model=None)
def me(current_user: dict = Depends(get_current_user)):
    return {k: v for k, v in current_user.items() if k != "password_hash"}
