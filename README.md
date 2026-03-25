# 📰 GeekNews AI Slack Bot

GeekNews RSS 피드를 가져와 Gemini AI로 카테고리/중요도를 분류한 뒤, 매일 Slack에 요약 알림을 보내는 봇입니다.

## 동작 흐름

```
GeekNews RSS → 뉴스 수집 → Gemini AI 분류 → Slack 웹훅 전송
                (rss.js)    (classifier.js)   (slack.js)
```

## Slack 메시지 예시

```
📰 Daily GeekNews — 2026년 3월 25일 화요일
총 12개 뉴스가 AI에 의해 분류되었습니다.

━━━ 🤖 AI/ML (3건) ━━━
🔴 GPT-5 출시 소식
🟡 새로운 오픈소스 LLM 벤치마크
🟢 AI 아트 트렌드 정리

━━━ 🔒 보안 (2건) ━━━
🔴 주요 취약점 발견
🟡 패스워드 매니저 비교

...
```

## 사전 준비

### 1. Google Gemini API Key 발급
- [Google AI Studio](https://aistudio.google.com/) 에서 API Key 발급
- Gemini 2.5 Flash 모델 사용 (무료)

### 2. Slack Incoming Webhook 설정
1. [Slack API](https://api.slack.com/apps) → **Create New App** → **From scratch**
2. 앱 이름 입력 (예: `GeekNews Bot`), 워크스페이스 선택
3. 좌측 메뉴 **Incoming Webhooks** → **Activate** 토글 ON
4. **Add New Webhook to Workspace** → 채널 선택 → **Allow**
5. 생성된 Webhook URL 복사 (`https://hooks.slack.com/services/...`)

## 로컬 실행

```bash
# 의존성 설치
npm install

# 테스트 (Slack 미전송, RSS 파싱 + AI 분류 결과만 확인)
GEMINI_API_KEY=AIza... node src/test.js

# 실제 실행 (Slack 전송)
GEMINI_API_KEY=AIza... SLACK_WEBHOOK_URL=https://hooks.slack.com/... node src/local.js
```

## 배포

### Option A: Vercel (추천)

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel

# 환경변수 설정
vercel env add GEMINI_API_KEY
vercel env add SLACK_WEBHOOK_URL

# 프로덕션 배포
vercel --prod
```

`vercel.json`에 cron이 설정되어 있어서 매일 UTC 00:00 (KST 09:00)에 자동 실행됩니다.

> ⚠️ Vercel Cron은 **Pro 플랜 이상**에서 사용 가능합니다. Hobby 플랜에서는 하루 1회만 가능합니다.

### Option B: AWS Lambda + EventBridge

```bash
# 1. Lambda 배포 패키지 생성
npm install --production
zip -r function.zip src/ node_modules/ package.json

# 2. Lambda 함수 생성 (AWS CLI)
aws lambda create-function \
  --function-name geeknews-slack-bot \
  --runtime nodejs20.x \
  --handler src/index.handler \
  --zip-file fileb://function.zip \
  --role arn:aws:iam::YOUR_ACCOUNT:role/lambda-role \
  --timeout 30 \
  --memory-size 256 \
  --environment "Variables={GEMINI_API_KEY=sk-...,SLACK_WEBHOOK_URL=https://hooks.slack.com/...}"

# 3. EventBridge 스케줄 생성 (매일 KST 09:00 = UTC 00:00)
aws events put-rule \
  --name geeknews-daily \
  --schedule-expression "cron(0 0 * * ? *)"

aws events put-targets \
  --rule geeknews-daily \
  --targets "Id"="1","Arn"="arn:aws:lambda:...:function:geeknews-slack-bot"
```

### Option C: GitHub Actions (무료)

`.github/workflows/daily.yml` 파일을 만들어서 사용할 수도 있습니다:

```yaml
name: Daily GeekNews
on:
  schedule:
    - cron: '0 0 * * *'  # UTC 00:00 = KST 09:00
  workflow_dispatch:  # 수동 실행용

jobs:
  send:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install
      - run: node src/local.js
        env:
          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

## 프로젝트 구조

```
geeknews-slack-bot/
├── api/
│   └── cron.js          # Vercel 서버리스 엔드포인트
├── src/
│   ├── index.js         # 메인 핸들러 (Lambda + 범용)
│   ├── rss.js           # GeekNews RSS 파싱
│   ├── classifier.js    # Gemini AI 분류
│   ├── formatter.js     # Slack 메시지 포맷팅
│   ├── slack.js         # Slack Webhook 전송
│   ├── local.js         # 로컬 실행 스크립트
│   └── test.js          # 테스트 (Slack 미전송)
├── .env.example
├── .gitignore
├── package.json
├── vercel.json          # Vercel cron 설정
└── README.md
```

## 커스터마이징

### 카테고리 변경
`src/classifier.js`의 `CATEGORIES` 객체를 수정하면 원하는 카테고리로 변경할 수 있습니다.

### 알림 시간 변경
- **Vercel**: `vercel.json`의 `schedule` 값 변경
- **AWS**: EventBridge 규칙의 cron expression 변경
- **GitHub Actions**: workflow 파일의 `cron` 값 변경

### 뉴스 수집 범위 변경
`src/index.js`에서 `fetchGeekNews(24)`의 숫자를 변경하면 수집 범위(시간)를 조절할 수 있습니다.

## 비용

- **Gemini API**: 무료 (10 RPM, 20 RPD)
- **Vercel Hobby**: 무료 (Cron은 하루 1회 제한)
- **AWS Lambda**: 프리 티어 내 무료
- **GitHub Actions**: 퍼블릭 레포 무료
# bot-geeknews
