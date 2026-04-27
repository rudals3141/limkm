-- ============================================================
-- 사용자 초기 데이터 삽입 스크립트
-- 실제 DB 테이블: _TDAEmp, _TDADept, _THROrgPos
-- ============================================================

-- [STEP 1] 재직 중인 사원을 journal_users 테이블에 삽입
-- RetireDate = '99991231' 이면 재직 중 (퇴직자는 실제 날짜)
-- CompanySeq = 1 (본사)

INSERT INTO journal_users (user_id, emp_no, password_hash, role)
SELECT
    e.EmpSeq,       -- 사원 일련번호 (PK)
    e.Empid,        -- 사번 (ex: '22050201')
    NULL,           -- 초기 비밀번호 없음 → STEP 3에서 일괄 설정
    'user'          -- 기본 역할
FROM _TDAEmp e
WHERE e.CompanySeq = 1
  AND e.RetireDate = '99991231'   -- 재직 중인 사원만
  AND NOT EXISTS (
      SELECT 1 FROM journal_users j WHERE j.user_id = e.EmpSeq
  );


-- [STEP 2] 관리자/팀장 역할 설정
-- 사번(Empid) 기준으로 역할 변경 (실제 사번으로 수정 후 실행)
-- UPDATE journal_users SET role = 'admin'       WHERE emp_no = '본인사번';
-- UPDATE journal_users SET role = 'team_leader' WHERE emp_no IN ('사번1', '사번2');
-- UPDATE journal_users SET role = 'part_leader' WHERE emp_no IN ('사번3', '사번4');


-- [STEP 3] 초기 비밀번호 일괄 설정
-- 비밀번호: '1234'  → bcrypt hash
UPDATE journal_users
SET password_hash = '$2b$12$EWs03Wb5RMqMAEnD4ykDE.g6xumNfF6PvmUMegv.uDJZgbDMMvErm'
WHERE password_hash IS NULL;


-- ============================================================
-- [STEP 4] vw_journal_users 뷰 생성 (실제 테이블 기준)
-- ============================================================

CREATE OR ALTER VIEW vw_journal_users AS
SELECT
    ju.user_id,
    ju.emp_no,
    e.EmpName           AS name,
    d.DeptSeq           AS dept_id,
    d.DeptName          AS dept_name,
    p.PosName           AS position_name,
    ju.role,
    ju.password_hash,
    ju.is_active
FROM journal_users ju
JOIN _TDAEmp e      ON e.EmpSeq   = ju.user_id AND e.CompanySeq = 1
JOIN _TDADept d     ON d.DeptSeq  = e.DeptSeq  AND d.CompanySeq = 1
LEFT JOIN _THROrgPos p ON p.PosSeq = e.PosSeq  AND p.CompanySeq = 1
WHERE e.RetireDate = '99991231';
