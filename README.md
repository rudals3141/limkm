# 업무일지 시스템 (Work Journal System)

Google Calendar 스타일의 드래그 기반 업무일지 관리 시스템

## 기술 스택

| 영역 | 기술 |
|------|------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui |
| 상태관리 | Zustand (auth) + TanStack Query (server state) |
| 차트 | Recharts |
| Backend | FastAPI (Python) |
| DB 드라이버 | pyodbc |
| DB | MSSQL (Microsoft SQL Server) |
| 인증 | JWT (access + refresh token, httpOnly cookie) |

## 주요 기능

### 업무일지 (캘린더)
- 주간 보기 (Google Calendar 스타일)
- **드래그로 시간대 선택** → 업무 등록 모달 팝업
- 30분 단위 슬롯 (00:00 ~ 23:30, 총 48 슬롯)
- 업무 블록 클릭으로 수정/삭제

### 프로젝트 관리
- 파트장/팀장이 프로젝트(업무 구분) 등록
- 색상 지정으로 캘린더에 시각화
- 프로젝트 코드 기반 관리

### OKR 목표 관리
- 분기별 목표 등록 (팀 목표 → 개인 목표 연계)
- Key Results 수치 추적
- 프로젝트와 목표 연계

### 대시보드
- 개인: 프로젝트별 리소스 배분 (파이차트 + 바 그래프)
- 팀: 팀 전체 + 팀원 개별 리소스 배분 (팀장 전용)

## 프로젝트 구조

```
limkm/
├── backend/          # FastAPI 서버
│   ├── core/         # DB, 보안, 설정, 의존성
│   ├── routers/      # API 라우터
│   ├── schemas/      # Pydantic 모델
│   ├── main.py       # 앱 진입점
│   ├── .env          # 환경변수
│   └── requirements.txt
├── frontend/         # Vite + React
│   └── src/
│       ├── components/
│       │   ├── journal/  # 캘린더 (TimeGrid, 드래그 로직)
│       │   ├── layout/   # 사이드바, 레이아웃
│       │   └── ui/       # shadcn/ui 컴포넌트
│       ├── pages/        # 각 화면
│       ├── store/        # Zustand 상태
│       ├── lib/          # API, 유틸리티
│       └── types/        # TypeScript 타입
├── db/
│   ├── schema.sql    # 신규 테이블 DDL
│   └── seed_users.sql # 사용자 초기화 가이드
└── docs/
    └── SETUP.md      # 설치 가이드
```

## 빠른 시작

설치 상세 내용은 [docs/SETUP.md](docs/SETUP.md) 참고

```bash
# Backend
cd backend && pip install -r requirements.txt
uvicorn main:app --reload

# Frontend
cd frontend && npm install && npm run dev
```

## DB 연결 정보

`.env` 파일 참고 (backend/.env)
