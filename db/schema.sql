-- ============================================================
-- WORK JOURNAL DB SCHEMA
-- DB: SJM | Server: sws.sinjimoru.com:8223
-- ============================================================

-- [1] 업무일지 사용자 관리 (기존 사용자 테이블과 조인용 확장 테이블)
-- 기존 사용자 쿼리를 vw_journal_users 뷰로 제공 예정
-- 이 테이블은 비밀번호 및 역할 관리용

CREATE TABLE journal_users (
    user_id         INT             PRIMARY KEY,    -- 기존 DB의 사원 ID와 매핑
    emp_no          NVARCHAR(20)    NOT NULL UNIQUE, -- 사번
    password_hash   NVARCHAR(255)   NULL,
    role            NVARCHAR(20)    NOT NULL DEFAULT 'user'
                    CHECK (role IN ('user', 'part_leader', 'team_leader', 'admin')),
    is_active       BIT             NOT NULL DEFAULT 1,
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2       NOT NULL DEFAULT GETDATE()
);

-- [2] 사용자 뷰 (기존 테이블 + journal_users JOIN)
-- ※ 아래 뷰는 기존 DB의 사용자 쿼리 확인 후 수정 필요
-- 기존 테이블 구조 확인 후 아래를 수정하세요
CREATE OR ALTER VIEW vw_journal_users AS
SELECT
    ju.user_id,
    ju.emp_no,
    -- 아래 컬럼들은 기존 사용자 테이블에서 JOIN하여 채워야 합니다
    -- 예시: e.EMP_NM AS name, e.DEPT_CD AS dept_id, d.DEPT_NM AS dept_name
    CAST(NULL AS NVARCHAR(100)) AS name,
    CAST(NULL AS INT)           AS dept_id,
    CAST(NULL AS NVARCHAR(100)) AS dept_name,
    CAST(NULL AS NVARCHAR(100)) AS position_name,
    ju.role,
    ju.password_hash,
    ju.is_active
FROM journal_users ju;
-- TODO: 기존 사용자 테이블 확인 후 JOIN 추가

-- [3] 프로젝트
CREATE TABLE projects (
    id              INT             IDENTITY(1,1) PRIMARY KEY,
    name            NVARCHAR(200)   NOT NULL,
    code            NVARCHAR(50)    UNIQUE NOT NULL,
    description     NVARCHAR(1000)  NULL,
    team_id         INT             NULL,
    color           NVARCHAR(7)     NOT NULL DEFAULT '#6366f1',
    status          NVARCHAR(20)    NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'archived')),
    created_by      INT             NOT NULL,
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2       NOT NULL DEFAULT GETDATE()
);

-- [4] 업무 일지 블록 (30분 단위 슬롯)
CREATE TABLE work_blocks (
    id              INT             IDENTITY(1,1) PRIMARY KEY,
    user_id         INT             NOT NULL,
    project_id      INT             NULL
                    REFERENCES projects(id) ON DELETE SET NULL,
    block_date      DATE            NOT NULL,
    start_slot      TINYINT         NOT NULL,   -- 0=00:00, 1=00:30, ..., 47=23:30
    end_slot        TINYINT         NOT NULL,   -- exclusive end (1~48)
    title           NVARCHAR(200)   NULL,
    memo            NVARCHAR(2000)  NULL,
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2       NOT NULL DEFAULT GETDATE(),

    CONSTRAINT chk_slot_range CHECK (start_slot >= 0 AND end_slot <= 48),
    CONSTRAINT chk_slot_order CHECK (start_slot < end_slot)
);

-- [5] OKR - 목표 (Objective)
CREATE TABLE okr_objectives (
    id              INT             IDENTITY(1,1) PRIMARY KEY,
    title           NVARCHAR(300)   NOT NULL,
    description     NVARCHAR(2000)  NULL,
    quarter         CHAR(6)         NOT NULL,   -- '2025Q1'
    owner_user_id   INT             NULL,
    owner_team_id   INT             NULL,
    parent_id       INT             NULL
                    REFERENCES okr_objectives(id) ON DELETE NO ACTION,
    project_id      INT             NULL
                    REFERENCES projects(id) ON DELETE SET NULL,
    status          NVARCHAR(20)    NOT NULL DEFAULT 'in_progress'
                    CHECK (status IN ('in_progress', 'achieved', 'cancelled')),
    created_by      INT             NOT NULL,
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2       NOT NULL DEFAULT GETDATE()
);

-- [6] OKR - 핵심 결과 (Key Result)
CREATE TABLE okr_key_results (
    id              INT             IDENTITY(1,1) PRIMARY KEY,
    objective_id    INT             NOT NULL
                    REFERENCES okr_objectives(id) ON DELETE CASCADE,
    title           NVARCHAR(300)   NOT NULL,
    target_value    DECIMAL(10,2)   NULL,
    current_value   DECIMAL(10,2)   NULL DEFAULT 0,
    unit            NVARCHAR(50)    NULL,
    due_date        DATE            NULL,
    status          NVARCHAR(20)    NOT NULL DEFAULT 'in_progress'
                    CHECK (status IN ('in_progress', 'achieved', 'cancelled')),
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2       NOT NULL DEFAULT GETDATE()
);

-- [7] 리프레시 토큰 세션
CREATE TABLE user_sessions (
    id              INT             IDENTITY(1,1) PRIMARY KEY,
    user_id         INT             NOT NULL,
    refresh_token   NVARCHAR(500)   NOT NULL UNIQUE,
    user_agent      NVARCHAR(300)   NULL,
    ip_address      NVARCHAR(45)    NULL,
    expires_at      DATETIME2       NOT NULL,
    created_at      DATETIME2       NOT NULL DEFAULT GETDATE(),
    revoked         BIT             NOT NULL DEFAULT 0
);

-- ============================================================
-- 인덱스
-- ============================================================
CREATE INDEX idx_work_blocks_user_date  ON work_blocks (user_id, block_date);
CREATE INDEX idx_work_blocks_project    ON work_blocks (project_id);
CREATE INDEX idx_okr_objectives_quarter ON okr_objectives (quarter, owner_user_id);
CREATE INDEX idx_okr_objectives_parent  ON okr_objectives (parent_id);
CREATE INDEX idx_user_sessions_token    ON user_sessions (refresh_token) WHERE revoked = 0;
CREATE INDEX idx_user_sessions_user     ON user_sessions (user_id, expires_at);
