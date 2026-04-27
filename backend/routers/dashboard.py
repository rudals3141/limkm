from fastapi import APIRouter, Depends, Query
from datetime import date
from typing import Optional
import pyodbc

from core.database import get_db_dep
from core.dependencies import get_current_user, require_team_leader

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _calc_resource(conn, user_id: int, date_from: date, date_to: date) -> dict:
    cursor = conn.cursor()
    # Total slots used
    cursor.execute(
        """
        SELECT COALESCE(SUM(end_slot - start_slot), 0)
        FROM work_blocks
        WHERE user_id = ? AND block_date BETWEEN ? AND ?
        """,
        user_id, date_from, date_to,
    )
    total_slots = cursor.fetchone()[0]

    # Per project
    cursor.execute(
        """
        SELECT p.id, p.name, p.color,
               SUM(wb.end_slot - wb.start_slot) AS slots
        FROM work_blocks wb
        LEFT JOIN projects p ON p.id = wb.project_id
        WHERE wb.user_id = ? AND wb.block_date BETWEEN ? AND ?
        GROUP BY p.id, p.name, p.color
        ORDER BY slots DESC
        """,
        user_id, date_from, date_to,
    )
    by_project = []
    for r in cursor.fetchall():
        hours = (r[3] * 30) / 60
        pct = round(r[3] / total_slots * 100, 1) if total_slots > 0 else 0
        by_project.append({
            "project_id": r[0],
            "project_name": r[1] or "미분류",
            "color": r[2] or "#94a3b8",
            "slots": r[3],
            "hours": hours,
            "percentage": pct,
        })

    # Daily breakdown
    cursor.execute(
        """
        SELECT wb.block_date, p.name, SUM(wb.end_slot - wb.start_slot) AS slots
        FROM work_blocks wb
        LEFT JOIN projects p ON p.id = wb.project_id
        WHERE wb.user_id = ? AND wb.block_date BETWEEN ? AND ?
        GROUP BY wb.block_date, p.name
        ORDER BY wb.block_date
        """,
        user_id, date_from, date_to,
    )
    daily = {}
    for r in cursor.fetchall():
        d = str(r[0])
        if d not in daily:
            daily[d] = []
        daily[d].append({"project": r[1] or "미분류", "slots": r[2], "hours": (r[2] * 30) / 60})

    return {
        "total_slots": total_slots,
        "total_hours": (total_slots * 30) / 60,
        "by_project": by_project,
        "daily": daily,
    }


@router.get("/me")
def my_dashboard(
    date_from: date = Query(...),
    date_to: date = Query(...),
    current_user: dict = Depends(get_current_user),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    data = _calc_resource(conn, current_user["user_id"], date_from, date_to)
    data["user"] = {
        "user_id": current_user["user_id"],
        "name": current_user["name"],
        "dept_name": current_user["dept_name"],
    }
    return data


@router.get("/team")
def team_dashboard(
    date_from: date = Query(...),
    date_to: date = Query(...),
    current_user: dict = Depends(require_team_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT user_id, name, position_name
        FROM vw_journal_users
        WHERE dept_id = ? AND is_active = 1
        ORDER BY name
        """,
        current_user["dept_id"],
    )
    members = cursor.fetchall()

    team_data = []
    for m in members:
        member_data = _calc_resource(conn, m[0], date_from, date_to)
        member_data["user"] = {
            "user_id": m[0],
            "name": m[1],
            "position_name": m[2],
        }
        team_data.append(member_data)

    # Aggregate by project
    project_totals: dict = {}
    for m in team_data:
        for bp in m["by_project"]:
            key = bp["project_id"] or "none"
            if key not in project_totals:
                project_totals[key] = {
                    "project_id": bp["project_id"],
                    "project_name": bp["project_name"],
                    "color": bp["color"],
                    "slots": 0, "hours": 0,
                }
            project_totals[key]["slots"] += bp["slots"]
            project_totals[key]["hours"] += bp["hours"]

    total_team_slots = sum(v["slots"] for v in project_totals.values())
    for v in project_totals.values():
        v["percentage"] = round(v["slots"] / total_team_slots * 100, 1) if total_team_slots > 0 else 0

    return {
        "team_name": current_user["dept_name"],
        "member_count": len(members),
        "total_slots": total_team_slots,
        "total_hours": (total_team_slots * 30) / 60,
        "by_project": list(project_totals.values()),
        "members": team_data,
    }


@router.get("/team/member/{user_id}")
def member_dashboard(
    user_id: int,
    date_from: date = Query(...),
    date_to: date = Query(...),
    current_user: dict = Depends(require_team_leader),
    conn: pyodbc.Connection = Depends(get_db_dep),
):
    cursor = conn.cursor()
    cursor.execute(
        "SELECT user_id, name, dept_id FROM vw_journal_users WHERE user_id = ?",
        user_id,
    )
    row = cursor.fetchone()
    if not row:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다")

    data = _calc_resource(conn, user_id, date_from, date_to)
    data["user"] = {"user_id": row[0], "name": row[1]}
    return data
