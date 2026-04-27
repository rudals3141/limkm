from fastapi import APIRouter, Depends, HTTPException
import pyodbc

from core.database import get_db_dep
from core.dependencies import get_current_user, require_admin
from core.security import verify_password, hash_password
from schemas.user import PasswordChangeRequest, UserRead, UserRoleUpdate

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {k: v for k, v in current_user.items() if k != "password_hash"}


@router.patch("/me/password")
def change_password(
    req: PasswordChangeRequest,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    if not verify_password(req.current_password, current_user["password_hash"]):
        raise HTTPException(status_code=400, detail="현재 비밀번호가 올바르지 않습니다")

    new_hash = hash_password(req.new_password)
    cursor = conn.cursor()
    # N'' literal 사용: pyodbc cp949 인코딩이 bcrypt 해시(NVARCHAR)를 깨뜨리는 것을 방지
    sql = (
        "UPDATE journal_users SET password_hash = N'"
        + new_hash
        + "', updated_at = GETDATE() WHERE user_id = ?"
    )
    cursor.execute(sql, current_user["user_id"])
    return {"ok": True, "message": "비밀번호가 변경되었습니다"}


@router.get("/", dependencies=[Depends(require_admin)])
def list_users(conn: pyodbc.Connection = Depends(get_db_dep)):
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT user_id, emp_no, name, dept_id, dept_name, position_name, role
        FROM vw_journal_users
        WHERE is_active = 1
        ORDER BY dept_name, name
        """
    )
    rows = cursor.fetchall()
    return [
        {
            "user_id": r[0], "emp_no": r[1], "name": r[2],
            "dept_id": r[3], "dept_name": r[4],
            "position_name": r[5], "role": r[6],
        }
        for r in rows
    ]


@router.get("/team")
def list_team_members(
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    """팀장 이상: 같은 팀 멤버 조회"""
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT user_id, emp_no, name, dept_id, dept_name, position_name, role
        FROM vw_journal_users
        WHERE dept_id = ? AND is_active = 1
        ORDER BY name
        """,
        current_user["dept_id"],
    )
    rows = cursor.fetchall()
    return [
        {
            "user_id": r[0], "emp_no": r[1], "name": r[2],
            "dept_id": r[3], "dept_name": r[4],
            "position_name": r[5], "role": r[6],
        }
        for r in rows
    ]


@router.patch("/{user_id}/role", dependencies=[Depends(require_admin)])
def update_user_role(
    user_id: int,
    req: UserRoleUpdate,
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    valid_roles = ("user", "part_leader", "team_leader", "admin")
    if req.role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"유효하지 않은 역할: {req.role}")

    cursor = conn.cursor()
    cursor.execute(
        "UPDATE journal_users SET role = ?, updated_at = GETDATE() WHERE user_id = ?",
        req.role, user_id,
    )
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다")
    return {"ok": True}
