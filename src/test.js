import "dotenv/config";
import { fetchAllNews } from "./rss.js";
import { selectTopNewsFromAll } from "./classifier.js";
import { summarizeImportantNews } from "./summarizer.js";
import { formatSlackText } from "./formatter.js";

/**
 * Slack 전송 없이 전체 파이프라인을 테스트합니다.
 *
 * 사용법:
 *   GEMINI_API_KEY=AIza... node src/test.js
 */
async function main() {
  console.log("🧪 Tech News Bot - 테스트 모드 (Slack 미전송)\n");

  // 1) RSS
  console.log("📡 멀티 소스 RSS 가져오는 중...\n");
  const items = await fetchAllNews(48);

  if (items.length === 0) {
    console.log("뉴스가 없습니다.");
    return;
  }

  console.log(`\n📋 ${items.length}개 뉴스 수집\n`);

  if (!process.env.GEMINI_API_KEY) {
    console.log("⚠️  GEMINI_API_KEY가 없어 AI 선별을 건너뜁니다.");
    return;
  }

  // 2) AI Top 10 선별
  console.log("🤖 AI Top 10 선별 중...\n");
  const { important, recommended } = await selectTopNewsFromAll(items);
  console.log(`선별 결과: 🔴 ${important.length}건 · 🟡 ${recommended.length}건\n`);

  // 3) 🔴 주요 뉴스 원문 요약
  let summarizedImportant = important;
  if (important.length > 0) {
    console.log("📖 주요 뉴스 원문 요약 중...\n");
    summarizedImportant = await summarizeImportantNews(important);
  }

  // 4) 결과 출력
  const { text } = formatSlackText({
    important: summarizedImportant,
    recommended,
    totalCount: items.length,
  });
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Slack에 전송될 메시지 미리보기:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  console.log(text);
}

main().catch(console.error);
