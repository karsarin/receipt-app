# Receipt App

영수증 OCR + 지출 관리. Upstage Universal Information Extraction으로 영수증 이미지를 구조화 데이터로 변환하고, 대시보드 한 화면에 모아 본다.

## 기능

- **영수증 업로드** (`/upload`) — 이미지 선택 → Upstage OCR → 매장명·일시·합계·부가세·결제수단·품목까지 자동 추출 → 폼에서 검토·수정 → 저장
- **대시보드** (`/`) — 이번 달 지출/건수/전체 합계, 최근 일별 지출 막대, 매장별 지출 Top 8, 최근 영수증 테이블
- **영수증 상세** (`/receipts/[id]`) — 메타 정보 + 품목 표 + OCR 원본 응답 펼치기 + 삭제

## 스택

- **Web + API** — Next.js 15 (App Router) · React 19 · Tailwind CSS
  - 페이지(서버 컴포넌트)는 Drizzle 클라이언트를 직접 호출
  - 클라이언트 컴포넌트는 `/api/receipts/*` Route Handlers로 호출
- **OCR** — [Upstage Universal Information Extraction](https://console.upstage.ai/docs/capabilities/information-extraction) (`information-extract` 모델)
- **DB** — [Neon serverless Postgres](https://neon.tech/) + Drizzle ORM (`packages/db`)
- **모노레포** — pnpm workspaces + Turborepo

## 디렉토리

```
apps/
  web/                         Next.js 풀스택 (port 3000)
    app/
      page.tsx                 대시보드
      upload/page.tsx          업로드 + OCR
      receipts/[id]/page.tsx   상세
      api/receipts/            Route Handlers
        ocr/route.ts           POST — Upstage 호출
        route.ts               GET 목록 / POST 생성
        [id]/route.ts          GET / PATCH / DELETE
      lib/
        store.ts               Drizzle/Neon CRUD (server-only)
        upstage.ts             Upstage IE 호출 (server-only)
        api.ts                 공유 타입 + 포맷 헬퍼
packages/
  db/                          Drizzle 스키마 + Neon 클라이언트
images/                        샘플 영수증 이미지 (테스트용 가짜 데이터)
```

## 로컬 실행

### 1. 의존성 설치
```bash
pnpm install
```

### 2. 환경변수 설정
`.env.example`을 `.env`로 복사 후 두 값을 채운다:

```bash
cp .env.example .env
```

| 변수 | 어디서 발급 |
| --- | --- |
| `DATABASE_URL` | https://console.neon.tech/ → New Project → Connection string 복사 |
| `UPSTAGE_API_KEY` | https://console.upstage.ai/ → API Keys |

### 3. DB 스키마 적용
```bash
pnpm db:push
```
Neon 콘솔에서 `receipts`, `receipt_items` 테이블이 생성되었는지 확인.

### 4. 개발 서버 기동
```bash
pnpm dev
```
- <http://localhost:3000>

## API 엔드포인트

전부 `/api/receipts` 아래의 Next.js Route Handlers.

| Method | Path | 설명 |
| --- | --- | --- |
| POST | `/api/receipts/ocr` | multipart `file` → Upstage IE → 구조화 영수증 JSON |
| GET | `/api/receipts` | 목록 (품목 제외, txAt 내림차순) |
| GET | `/api/receipts/:id` | 단건 (품목 포함) |
| POST | `/api/receipts` | 생성 |
| PATCH | `/api/receipts/:id` | 부분 수정 |
| DELETE | `/api/receipts/:id` | 삭제 |

## 보안 주의 ⚠️

- **`.env` 절대 커밋 금지.** `UPSTAGE_API_KEY`/`DATABASE_URL`이 노출되면 즉시 회전(rotate). 공유는 `.env.example`로만.
- **영수증 데이터는 PII** — 매장명·일시·금액·카드 끝 4자리·OCR 원본까지 포함. 이슈/PR에 첨부 시 `rawOcr`와 `cardLast4` 마스킹.
- **스크린샷도 영수증 화면 포함 가능** — 루트의 `dashboard-*.png`, `upload-*.png`, `detail-*.png` 패턴은 `.gitignore` 처리됨.
- **`images/` 폴더**는 테스트용 가짜 영수증 (고정 카드번호/사업자번호). 실제 개인 영수증은 두지 말 것.

## Vercel 배포

### 1. Neon DB 준비
이미 로컬에서 `DATABASE_URL` 발급해 둔 상태라면 그대로 사용. Vercel용 별도 DB가 필요한 게 아니라 같은 Neon 인스턴스를 가리키면 된다.

### 2. Vercel 프로젝트 생성
- https://vercel.com/new
- GitHub 레포 import
- **Root Directory** = `apps/web` (중요)
- Framework Preset: `Next.js` (자동 감지)
- Build/Install 명령은 기본값 유지 (Vercel이 monorepo 자동 처리)

### 3. 환경변수 설정
Settings → Environment Variables에 둘 다 등록 (Production / Preview / Development 모두):

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Neon connection string |
| `UPSTAGE_API_KEY` | Upstage API 키 |

### 4. Deploy
`main` 푸시 → 자동 빌드 → 배포.

> Neon은 서버리스 친화적이라 Vercel Edge/Node 양쪽 모두에서 작동. 현재 API Routes는 `runtime = "nodejs"`로 고정 (multipart 업로드 처리를 위해).
