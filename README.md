# Receipt App

영수증 OCR + 지출 관리. Upstage Universal Information Extraction으로 영수증 이미지를 구조화 데이터로 변환하고, 대시보드 한 화면에 모아 본다.

## 기능

- **영수증 업로드** (`/upload`) — 이미지 선택 → Upstage OCR → 매장명·일시·합계·부가세·결제수단·품목까지 자동 추출 → 폼에서 검토·수정 → 저장
- **대시보드** (`/`) — 이번 달 지출/건수/전체 합계, 최근 일별 지출 막대, 매장별 지출 Top 8, 최근 영수증 테이블
- **영수증 상세** (`/receipts/[id]`) — 메타 정보 + 품목 표 + OCR 원본 응답 펼치기 + 삭제

## 스택

- **Web** — Next.js 15 (App Router) · React 19 · Tailwind CSS
- **API** — Hono on Node (`@hono/node-server`) · tsx watch (dev)
- **OCR** — [Upstage Universal Information Extraction](https://console.upstage.ai/docs/capabilities/information-extraction) (`information-extract` 모델)
- **저장소** — 로컬 JSON 파일 (`apps/api/data/receipts.json`)
- **모노레포** — pnpm workspaces + Turborepo

> 📁 `packages/db`에는 Drizzle + Neon Postgres 스키마가 남아 있지만 현재 비활성. Vercel 등 휘발성 환경으로 배포하면서 영구 저장이 필요해지면 이쪽으로 다시 전환 가능.

## 디렉토리

```
apps/
  web/         Next.js (port 3000) — 3개 화면
  api/         Hono API (port 3001) — OCR + CRUD
    data/      영수증 JSON 저장소 (.gitignore)
packages/
  db/          Drizzle 스키마 (현재 미사용, Neon 전환용 보관)
images/        샘플 영수증 이미지 (테스트용 가짜 데이터)
```

## 로컬 실행

1. 의존성 설치
   ```bash
   pnpm install
   ```

2. `.env.example`을 `.env`로 복사 후 `UPSTAGE_API_KEY` 채우기
   ```bash
   cp .env.example .env
   # UPSTAGE_API_KEY=up_xxxxxxxx  ← https://console.upstage.ai/ 에서 발급
   ```

3. 환경변수 로드해서 두 서버 동시 기동 (Git Bash / WSL 기준)
   ```bash
   set -a; source .env; set +a
   pnpm dev
   ```
   - web: <http://localhost:3000>
   - api: <http://localhost:3001>

## 환경변수

| 변수 | 용도 | 필수 |
| --- | --- | --- |
| `UPSTAGE_API_KEY` | Upstage IE 호출 | ✅ |
| `WEB_ORIGIN` | API의 CORS allow origin (기본 `http://localhost:3000`) | |
| `NEXT_PUBLIC_API_URL` | 브라우저에서 API 호출 (기본 `http://localhost:3001`) | 배포 시 ✅ |

`DATABASE_URL`은 현재 사용되지 않음 (`packages/db` 비활성).

## API 엔드포인트

| Method | Path | 설명 |
| --- | --- | --- |
| GET | `/health` | liveness |
| POST | `/receipts/ocr` | multipart `file` → Upstage IE → 구조화 영수증 JSON |
| GET | `/receipts` | 목록 (품목 제외, txAt 내림차순) |
| GET | `/receipts/:id` | 단건 (품목 포함) |
| POST | `/receipts` | 생성 (`{ merchant, txAt, totalAmount, items[], ... }`) |
| PATCH | `/receipts/:id` | 부분 수정 |
| DELETE | `/receipts/:id` | 삭제 |

## 보안 주의 ⚠️

- **`.env` 절대 커밋 금지.** `UPSTAGE_API_KEY`가 노출되면 즉시 Upstage 콘솔에서 회전(rotate). 공유는 `.env.example`로만.
- **영수증 데이터는 PII.** `apps/api/data/receipts.json`에 매장명·일시·금액·카드 끝 4자리·OCR 원본까지 저장되며, `.gitignore`로 차단되어 있다. 이슈/PR에 첨부할 일이 있으면 `rawOcr` 필드와 `cardLast4` 마스킹 후 공유.
- **스크린샷도 영수증 화면을 포함**할 수 있어 루트의 `dashboard-*.png`, `upload-*.png`, `detail-*.png` 패턴은 ignore 처리됨.
- **`images/` 폴더**는 테스트용 가짜 영수증(고정된 카드번호·사업자번호 패턴). 실제 개인 영수증을 여기 두고 커밋하지 말 것.

## GitHub 연동

```bash
git init
git add .
git status                    # ⚠️ .env, apps/api/data/ 가 목록에 없는지 한 번 더 확인
git commit -m "Initial commit: receipt OCR app"
git branch -M main
git remote add origin git@github.com:<your-name>/receipt-app.git
git push -u origin main
```

## Vercel 배포 (옵션)

기존 README 참조 — `web` / `api` 두 프로젝트를 같은 레포에 연결.

| 항목 | web | api |
| --- | --- | --- |
| Root Directory | `apps/web` | `apps/api` |
| Install | `cd ../.. && pnpm install --frozen-lockfile` | 동일 |
| Build | `cd ../.. && pnpm turbo run build --filter=web...` | `--filter=api...` |
| Include source files outside root | ON | ON |

⚠️ Vercel 함수는 휘발성 파일시스템이라 JSON 저장소가 유지되지 않음. 배포 시점에는 Neon 등 영구 DB로 전환 필요 (`packages/db` 스키마 재활성화).
