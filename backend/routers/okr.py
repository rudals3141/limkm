from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
import pyodbc

from core.database import get_db_dep
from core.dependencies import get_current_user, require_leader, require_team_leader
from schemas.okr import ObjectiveCreate, ObjectiveUpdate, KeyResultCreate, KeyResultUpdate

router = APIRouter(prefix="/api/okr", tags=["okr"])


def _build_objective(row, key_results=None, children=None) -> dict:
    return {
        "id": row[0], "title": row[1], "description": row[2],
        "quarter": row[3], "owner_user_id": row[4], "owner_user_name": row[5],
        "owner_team_id": row[6], "owner_team_name": row[7],
        "parent_id": row[8], "project_id": row[9], "project_name": row[10],
        "status": row[11], "created_by": row[12], "created_at": row[13],
        "key_results": key_results or [],
        "children": children or [],
    }


def _get_key_results(conn, objective_id: int) -> list:
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, objective_id, title, target_value, current_value, unit, due_date, status
        FROM okr_key_results WHERE objective_id = ?
        ORDER BY id
        """,
        objective_id,
    )
    rows = cursor.fetchall()
    results = []
    for r in rows:
        progress = None
        if r[3] and r[3] > 0:
            progress = round((r[4] or 0) / r[3] * 100, 1)
        results.append({
            "id": r[0], "objective_id": r[1], "title": r[2],
            "target_value": r[3], "current_value": r[4],
            "unit": r[5], "due_date": r[6], "status": r[7],
            "progress": progress,
        })
    return results


OBJ_SELECT = """
    SELECT o.id, o.title, o.description, o.quarter,
           o.owner_user_id, ou.name,
           o.owner_team_id, NULL,
           o.parent_id, o.project_id, p.name,
           o.status, o.created_by, o.created_at
    FROM okr_objectives o
    LEFT JOIN vw_journal_users ou ON ou.user_id = o.owner_user_id
    LEFT JOIN projects p ON p.id = o.project_id
"""


@router.get("/objectives")
def list_objectives(
    quarter: Optional[str] = Query(None),
    owner_user_id: Optional[int] = Query(None),
    owner_team_id: Optional[int] = Query(None),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    where = ["o.parent_id IS NULL"]
    params = []

    if quarter:
        where.append("o.quarter = ?"); params.append(quarter)
    if owner_user_id:
        where.append("o.owner_user_id = ?"); params.append(owner_user_id)
    if owner_team_id:
        where.append("o.owner_team_id = ?"); params.append(owner_team_id)
    elif current_user["role"] not in ("team_leader", "admin") and not owner_user_id:
        # Regular users: see team objectives + their own
        where.append("(o.owner_team_id = ? OR o.owner_user_id = ?)")
        params.extend([current_user["dept_id"], current_user["user_id"]])

    query = f"{OBJ_SELECT} WHERE {' AND '.join(where)} ORDER BY o.quarter DESC, o.id"
    cursor.execute(query, params)
    rows = cursor.fetchall()

    result = []
    for row in rows:
        obj = _build_objective(row, key_results=_get_key_results(conn, row[0]))
        # Load children
        cursor2 = conn.cursor()
        cursor2.execute(
            f"{OBJ_SELECT} WHERE o.parent_id = ? ORDER BY o.id",
            row[0],
        )
        children = [
            _build_objective(cr, key_results=_get_key_results(conn, cr[0]))
            for cr in cursor2.fetchall()
        ]
        obj["children"] = children
        result.append(obj)
    return result


@router.post("/objectives")
def create_objective(
    req: ObjectiveCreate,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    # 팀 목표(parent_id 없음)는 리더 이상만 등록 가능
    if req.parent_id is None and current_user["role"] not in ("part_leader", "team_leader", "admin"):
        raise HTTPException(status_code=403, detail="팀 목표는 팀장/파트장만 등록할 수 있습니다")

    # 개인 목표 등록 시 owner_user_id 미지정이면 현재 사용자로 자동 설정
    owner_user_id = req.owner_user_id
    if req.parent_id is not None and owner_user_id is None:
        owner_user_id = current_user["user_id"]

    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO okr_objectives
            (title, description, quarter, owner_user_id, owner_team_id,
             parent_id, project_id, created_by)
        OUTPUT INSERTED.id
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        req.title, req.description, req.quarter,
        owner_user_id, req.owner_team_id,
        req.parent_id, req.project_id, current_user["user_id"],
    )
    new_id = cursor.fetchone()[0]

    # Insert key results
    for kr in (req.key_results or []):
        cursor.execute(
            """
            INSERT INTO okr_key_results (objective_id, title, target_value, unit, due_date)
            VALUES (?, ?, ?, ?, ?)
            """,
            new_id, kr.title, kr.target_value, kr.unit, kr.due_date,
        )

    cursor.execute(f"{OBJ_SELECT} WHERE o.id = ?", new_id)
    return _build_objective(cursor.fetchone(), key_results=_get_key_results(conn, new_id))


@router.put("/objectives/{objective_id}")
def update_objective(
    objective_id: int,
    req: ObjectiveUpdate,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        "SELECT created_by, owner_user_id FROM okr_objectives WHERE id = ?",
        objective_id,
    )
    row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="목표를 찾을 수 없습니다")

    if (row[0] != current_user["user_id"] and row[1] != current_user["user_id"]
            and current_user["role"] not in ("team_leader", "admin")):
        raise HTTPException(status_code=403, detail="수정 권한이 없습니다")

    updates, params = [], []
    if req.title is not None:
        updates.append("title = ?"); params.append(req.title)
    if req.description is not None:
        updates.append("description = ?"); params.append(req.description)
    if req.project_id is not None:
        updates.append("project_id = ?"); params.append(req.project_id)
    if req.status is not None:
        updates.append("status = ?"); params.append(req.status)

    if updates:
        updates.append("updated_at = GETDATE()")
        params.append(objective_id)
        cursor.execute(f"UPDATE okr_objectives SET {', '.join(updates)} WHERE id = ?", params)

    return {"ok": True}


@router.delete("/objectives/{objective_id}")
def delete_objective(
    objective_id: int,
    current_user: dict = Depends(require_team_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE okr_objectives SET status = 'cancelled', updated_at = GETDATE() WHERE id = ?",
        objective_id,
    )
    return {"ok": True}


@router.post("/objectives/{objective_id}/key-results")
def add_key_result(
    objective_id: int,
    req: KeyResultCreate,
    current_user: dict = Depends(require_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO okr_key_results (objective_id, title, target_value, unit, due_date)
        OUTPUT INSERTED.id
        VALUES (?, ?, ?, ?, ?)
        """,
        objective_id, req.title, req.target_value, req.unit, req.due_date,
    )
    new_id = cursor.fetchone()[0]
    krs = _get_key_results(conn, objective_id)
    return next(kr for kr in krs if kr["id"] == new_id)


@router.put("/key-results/{kr_id}")
def update_key_result(
    kr_id: int,
    req: KeyResultUpdate,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    updates, params = [], []
    if req.title is not None:
        updates.append("title = ?"); params.append(req.title)
    if req.target_value is not None:
        updates.append("target_value = ?"); params.append(req.target_value)
    if req.current_value is not None:
        updates.append("current_value = ?"); params.append(req.current_value)
    if req.unit is not None:
        updates.append("unit = ?"); params.append(req.unit)
    if req.due_date is not None:
        updates.append("due_date = ?"); params.append(req.due_date)
    if req.status is not None:
        updates.append("status = ?"); params.append(req.status)

    if not updates:
        raise HTTPException(status_code=400, detail="변경할 내용이 없습니다")

    updates.append("updated_at = GETDATE()")
    params.append(kr_id)
    cursor.execute(f"UPDATE okr_key_results SET {', '.join(updates)} WHERE id = ?", params)
    return {"ok": True}


@router.get("/my-objectives")
def my_objectives(
    quarter: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    """개인 목표 페이지용: 내 부서 팀 목표를 헤더로, 하위에 내 개인 목표만 포함"""
    cursor = conn.cursor()

    team_where = ["o.parent_id IS NULL", "o.owner_team_id = ?"]
    team_params = [current_user["dept_id"]]
    if quarter:
        team_where.append("o.quarter = ?")
        team_params.append(quarter)

    cursor.execute(
        f"{OBJ_SELECT} WHERE {' AND '.join(team_where)} ORDER BY o.id",
        team_params,
    )
    team_rows = cursor.fetchall()

    result = []
    for row in team_rows:
        cursor2 = conn.cursor()
        cursor2.execute(
            f"{OBJ_SELECT} WHERE o.parent_id = ? AND o.owner_user_id = ? ORDER BY o.id",
            row[0], current_user["user_id"],
        )
        my_children = [
            _build_objective(cr, key_results=_get_key_results(conn, cr[0]))
            for cr in cursor2.fetchall()
        ]
        result.append(_build_objective(row, key_results=_get_key_results(conn, row[0]), children=my_children))

    return result


@router.delete("/key-results/{kr_id}")
def delete_key_result(
    kr_id: int,
    current_user: dict = Depends(require_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute("DELETE FROM okr_key_results WHERE id = ?", kr_id)
    return {"ok": True}
