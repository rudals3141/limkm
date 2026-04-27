from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import date
from typing import Optional
import pyodbc

from core.database import get_db_dep
from core.dependencies import get_current_user
from schemas.journal import WorkBlockCreate, WorkBlockUpdate, WorkBlockRead

router = APIRouter(prefix="/api/journal", tags=["journal"])


def _check_overlap(conn, user_id: int, block_date: date, start_slot: int, end_slot: int, exclude_id: Optional[int] = None):
    cursor = conn.cursor()
    query = """
        SELECT COUNT(*) FROM work_blocks
        WHERE user_id = ? AND block_date = ?
          AND start_slot < ? AND end_slot > ?
    """
    params = [user_id, block_date, end_slot, start_slot]
    if exclude_id:
        query += " AND id != ?"
        params.append(exclude_id)
    cursor.execute(query, params)
    count = cursor.fetchone()[0]
    return count > 0


def _row_to_dict(row) -> dict:
    return {
        "id": row[0],
        "user_id": row[1],
        "user_name": row[2],
        "project_id": row[3],
        "project_name": row[4],
        "project_color": row[5],
        "block_date": row[6],
        "start_slot": row[7],
        "end_slot": row[8],
        "title": row[9],
        "memo": row[10],
    }


@router.get("/blocks")
def get_blocks(
    date_from: date = Query(...),
    date_to: date = Query(...),
    user_id: Optional[int] = Query(None),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    target_user_id = user_id or current_user["user_id"]

    # Permission check for viewing others' blocks
    if target_user_id != current_user["user_id"]:
        if current_user["role"] not in ("part_leader", "team_leader", "admin"):
            raise HTTPException(status_code=403, detail="다른 사용자의 일지를 조회할 권한이 없습니다")

    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT wb.id, wb.user_id, u.name, wb.project_id,
               p.name, p.color, wb.block_date, wb.start_slot, wb.end_slot,
               wb.title, wb.memo
        FROM work_blocks wb
        JOIN vw_journal_users u ON u.user_id = wb.user_id
        LEFT JOIN projects p ON p.id = wb.project_id
        WHERE wb.user_id = ? AND wb.block_date BETWEEN ? AND ?
        ORDER BY wb.block_date, wb.start_slot
        """,
        target_user_id, date_from, date_to,
    )
    return [_row_to_dict(r) for r in cursor.fetchall()]


@router.post("/blocks")
def create_block(
    req: WorkBlockCreate,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    if _check_overlap(conn, current_user["user_id"], req.block_date, req.start_slot, req.end_slot):
        raise HTTPException(status_code=409, detail="해당 시간대에 이미 등록된 업무가 있습니다")

    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO work_blocks (user_id, project_id, block_date, start_slot, end_slot, title, memo)
        OUTPUT INSERTED.id
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        current_user["user_id"], req.project_id, req.block_date,
        req.start_slot, req.end_slot, req.title, req.memo,
    )
    new_id = cursor.fetchone()[0]

    cursor.execute(
        """
        SELECT wb.id, wb.user_id, u.name, wb.project_id,
               p.name, p.color, wb.block_date, wb.start_slot, wb.end_slot,
               wb.title, wb.memo
        FROM work_blocks wb
        JOIN vw_journal_users u ON u.user_id = wb.user_id
        LEFT JOIN projects p ON p.id = wb.project_id
        WHERE wb.id = ?
        """,
        new_id,
    )
    return _row_to_dict(cursor.fetchone())


@router.put("/blocks/{block_id}")
def update_block(
    block_id: int,
    req: WorkBlockUpdate,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        "SELECT user_id, block_date, start_slot, end_slot FROM work_blocks WHERE id = ?",
        block_id,
    )
    row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="블록을 찾을 수 없습니다")
    if row[0] != current_user["user_id"] and current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="수정 권한이 없습니다")

    block_date = row[1]
    new_start = req.start_slot if req.start_slot is not None else row[2]
    new_end = req.end_slot if req.end_slot is not None else row[3]

    if _check_overlap(conn, row[0], block_date, new_start, new_end, exclude_id=block_id):
        raise HTTPException(status_code=409, detail="해당 시간대에 이미 등록된 업무가 있습니다")

    updates = []
    params = []
    if req.project_id is not None:
        updates.append("project_id = ?"); params.append(req.project_id)
    if req.start_slot is not None:
        updates.append("start_slot = ?"); params.append(req.start_slot)
    if req.end_slot is not None:
        updates.append("end_slot = ?"); params.append(req.end_slot)
    if req.title is not None:
        updates.append("title = ?"); params.append(req.title)
    if req.memo is not None:
        updates.append("memo = ?"); params.append(req.memo)

    if not updates:
        raise HTTPException(status_code=400, detail="변경할 내용이 없습니다")

    updates.append("updated_at = GETDATE()")
    params.append(block_id)
    cursor.execute(f"UPDATE work_blocks SET {', '.join(updates)} WHERE id = ?", params)

    cursor.execute(
        """
        SELECT wb.id, wb.user_id, u.name, wb.project_id,
               p.name, p.color, wb.block_date, wb.start_slot, wb.end_slot,
               wb.title, wb.memo
        FROM work_blocks wb
        JOIN vw_journal_users u ON u.user_id = wb.user_id
        LEFT JOIN projects p ON p.id = wb.project_id
        WHERE wb.id = ?
        """,
        block_id,
    )
    return _row_to_dict(cursor.fetchone())


@router.delete("/blocks/{block_id}")
def delete_block(
    block_id: int,
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM work_blocks WHERE id = ?", block_id)
    row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="블록을 찾을 수 없습니다")
    if row[0] != current_user["user_id"] and current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="삭제 권한이 없습니다")

    cursor.execute("DELETE FROM work_blocks WHERE id = ?", block_id)
    return {"ok": True}
