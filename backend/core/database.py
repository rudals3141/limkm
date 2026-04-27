import pyodbc
from contextlib import contextmanager
from typing import Generator
from core.config import get_settings

settings = get_settings()

# Simple connection pool using a list
_pool: list[pyodbc.Connection] = []
POOL_SIZE = 5


def _create_connection() -> pyodbc.Connection:
    conn = pyodbc.connect(settings.connection_string, autocommit=False)
    # DB가 CP949(EUC-KR) 인코딩 사용 (한국 ERP 시스템)
    conn.setdecoding(pyodbc.SQL_CHAR, encoding="cp949")
    conn.setdecoding(pyodbc.SQL_WCHAR, encoding="utf-16-le")
    conn.setencoding(encoding="cp949")
    return conn


def get_connection() -> pyodbc.Connection:
    if _pool:
        conn = _pool.pop()
        try:
            conn.execute("SELECT 1")
            return conn
        except Exception:
            pass
    return _create_connection()


def release_connection(conn: pyodbc.Connection):
    if len(_pool) < POOL_SIZE:
        try:
            conn.rollback()
            _pool.append(conn)
        except Exception:
            pass
    else:
        try:
            conn.close()
        except Exception:
            pass


@contextmanager
def get_db() -> Generator[pyodbc.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        release_connection(conn)


def get_db_dep():
    """FastAPI dependency"""
    with get_db() as conn:
        yield conn
