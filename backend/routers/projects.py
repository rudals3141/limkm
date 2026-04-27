from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
import pyodbc

from core.database import get_db_dep
from core.dependencies import get_current_user, require_leader, require_team_leader
from schemas.project import ProjectCreate, ProjectUpdate

router = APIRouter(prefix="/api/projects", tags=["projects"])


def _row_to_dict(row) -> dict:
    return {
        "id": row[0], "name": row[1], "code": row[2],
        "description": row[3], "team_id": row[4], "color": row[5],
        "status": row[6], "created_by": row[7], "created_by_name": row[8],
        "created_at": row[9],
    }


@router.get("/")
def list_projects(
    status: str = Query("active"),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    if current_user["role"] in ("team_leader", "admin"):
        cursor.execute(
            """
            SELECT p.id, p.name, p.code, p.description, p.team_id, p.color,
                   p.status, p.created_by, u.name, p.created_at
            FROM projects p
            JOIN vw_journal_users u ON u.user_id = p.created_by
            WHERE p.status = ?
            ORDER BY p.created_at DESC
            """,
            status,
        )
    else:
        cursor.execute(
            """
            SELECT p.id, p.name, p.code, p.description, p.team_id, p.color,
                   p.status, p.created_by, u.name, p.created_at
            FROM projects p
            JOIN vw_journal_users u ON u.user_id = p.created_by
            WHERE p.status = ? AND (p.team_id = ? OR p.team_id IS NULL)
            ORDER BY p.created_at DESC
            """,
            status, current_user["dept_id"],
        )
    return [_row_to_dict(r) for r in cursor.fetchall()]


@router.post("/")
def create_project(
    req: ProjectCreate,
    current_user: dict = Depends(require_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    # Check code uniqueness
    cursor.execute("SELECT COUNT(*) FROM projects WHERE code = ?", req.code)
    if cursor.fetchone()[0] > 0:
        raise HTTPException(status_code=409, detail="이미 사용 중인 프로젝트 코드입니다")

    cursor.execute(
        """
        INSERT INTO projects (name, code, description, team_id, color, created_by)
        OUTPUT INSERTED.id
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        req.name, req.code, req.description,
        req.team_id or current_user["dept_id"],
        req.color, current_user["user_id"],
    )
    new_id = cursor.fetchone()[0]

    cursor.execute(
        """
        SELECT p.id, p.name, p.code, p.description, p.team_id, p.color,
               p.status, p.created_by, u.name, p.created_at
        FROM projects p
        JOIN vw_journal_users u ON u.user_id = p.created_by
        WHERE p.id = ?
        """,
        new_id,
    )
    return _row_to_dict(cursor.fetchone())


@router.get("/{project_id}")
def get_project(
    project_id: int,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT p.id, p.name, p.code, p.description, p.team_id, p.color,
               p.status, p.created_by, u.name, p.created_at
        FROM projects p
        JOIN vw_journal_users u ON u.user_id = p.created_by
        WHERE p.id = ?
        """,
        project_id,
    )
    row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    return _row_to_dict(row)


@router.put("/{project_id}")
def update_project(
    project_id: int,
    req: ProjectUpdate,
    current_user: dict = Depends(require_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute("SELECT created_by FROM projects WHERE id = ?", project_id)
    row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if row[0] != current_user["user_id"] and current_user["role"] not in ("team_leader", "admin"):
        raise HTTPException(status_code=403, detail="수정 권한이 없습니다")

    updates, params = [], []
    if req.name is not None:
        updates.append("name = ?"); params.append(req.name)
    if req.description is not None:
        updates.append("description = ?"); params.append(req.description)
    if req.color is not None:
        updates.append("color = ?"); params.append(req.color)
    if req.status is not None:
        updates.append("status = ?"); params.append(req.status)

    if not updates:
        raise HTTPException(status_code=400, detail="변경할 내용이 없습니다")

    updates.append("updated_at = GETDATE()")
    params.append(project_id)
    cursor.execute(f"UPDATE projects SET {', '.join(updates)} WHERE id = ?", params)
    return {"ok": True}


@router.delete("/{project_id}")
def archive_project(
    project_id: int,
    current_user: dict = Depends(require_team_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE projects SET status = 'archived', updated_at = GETDATE() WHERE id = ?",
        project_id,
    )
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    return {"ok": True}
