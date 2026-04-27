# 업무일지 시스템 — 설치 및 실행 가이드

## 시스템 요구사항

| 항목 | 버전 |
|------|------|
| Python | 3.11 이상 |
| Node.js | 18 이상 |
| ODBC Driver | Microsoft ODBC Driver 17 for SQL Server |
| OS | Windows 10/11 (64-bit) |

---

## 1. ODBC 드라이버 설치 (Windows)

Microsoft 공식 페이지에서 **ODBC Driver 17 for SQL Server** 를 다운받아 설치합니다.

설치 확인:
```powershell
Get-OdbcDriver | Where-Object { $_.Name -like "*SQL Server*" }
```

---

## 2. 백엔드 설치 및 실행

```bash
cd C:\Dev\limkm\backend

# 가상환경 생성
python -m venv venv
venv\Scripts\activate

# 의존성 설치
pip install -r requirements.txt

# 환경변수 파일 확인 (.env 파일)
# DB_SERVER, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD 설정

# 개발 서버 실행
uvicorn main:app --reload --host 0.0.0.0 --port 8005
```

Swagger UI 접속: http://localhost:8005/docs

---

## 3. DB 스키마 적용

1. SSMS 또는 Azure Data Studio로 `sws.sinjimoru.com:8223` / `SJM` 접속
2. `C:\Dev\limkm\db\schema.sql` 실행
3. `C:\Dev\limkm\db\seed_users.sql` 참고하여 사용자 뷰(`vw_journal_users`) 완성
   - **중요**: 기존 사용자 테이블 구조에 맞게 뷰를 수정해야 합니다
4. 관리자 계정 초기 비밀번호 설정:

```sql
-- 초기 비밀번호 해시 목록 (bcrypt)
-- '1234'      → $2b$12$EWs03Wb5RMqMAEnD4ykDE.g6xumNfF6PvmUMegv.uDJZgbDMMvErm
-- 'limkm1234' → $2b$12$zdvs5YbbPTff7.utRHP0pOR71326Uwwt/mer.lis2FM0jRbJ5RlIm
-- 'admin1234' → $2b$12$qEnUpKdil.wCCFclWmObl.HlV3SBIJLmVaPbJ/uRNiDf6aae3.Xr.

-- 예시: 사번 00001에 초기 비밀번호 'admin1234' 설정 + 관리자 권한 부여
UPDATE journal_users
SET password_hash = '$2b$12$qEnUpKdil.wCCFclWmObl.HlV3SBIJLmVaPbJ/uRNiDf6aae3.Xr.',
    role = 'admin'
WHERE emp_no = '관리자사번';

-- 다른 해시 생성이 필요한 경우 (backend 폴더에서 실행)
-- venv\Scripts\activate
-- python -c "from passlib.context import CryptContext; c=CryptContext(schemes=['bcrypt']); print(c.hash('원하는비밀번호'))"
```

---

## 4. 프론트엔드 설치 및 실행

```bash
cd C:\Dev\limkm\frontend

# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
```

접속: http://localhost:5175

---

## 5. 운영 배포

### 백엔드 (프로덕션)
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

### 프론트엔드 (빌드)
```bash
cd C:\Dev\limkm\frontend
npm run build
# dist/ 폴더를 Nginx 또는 IIS로 서빙
```

### 환경변수 (운영)
`.env` 파일에서 다음 항목을 반드시 변경:
- `SECRET_KEY`: 강력한 랜덤 문자열 (32자 이상)
- `FRONTEND_URL`: 실제 도메인

---

## 6. 사용자 역할 구조

| 역할 | 설명 | 주요 권한 |
|------|------|-----------|
| `user` | 일반 사용자 | 자신의 업무일지 CRUD |
| `part_leader` | 파트장 | 프로젝트 등록, OKR 개인 목표 등록 |
| `team_leader` | 팀장 | 팀 대시보드, 팀 OKR 등록, 프로젝트 삭제 |
| `admin` | 시스템 관리자 | 모든 기능 + 사용자 역할 관리 |

역할 변경:
```sql
UPDATE journal_users SET role = 'team_leader' WHERE emp_no = '사번';
```
