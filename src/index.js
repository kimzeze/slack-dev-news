import { fetchAllNews } from "./rss.js";
import { selectTopNewsFromAll } from "./classifier.js";
import { summarizeImportantNews } from "./summarizer.js";
import { formatSlackMessage, formatSlackText } from "./formatter.js";
import { sendToSlack } from "./slack.js";
import { nowKST, isBusinessDay, getHoursToFetch } from "./schedule.js";

/**
 * 메인 실행 함수
 * 1. 공휴일/주말 체크
 * 2. 멀티 소스 RSS에서 뉴스 가져오기
 * 3. Gemini AI가 Top 10 선별 (주요 5 + 추천 5)
 * 4. 🔴 주요 뉴스 원문 요약
 * 5. Slack Webhook으로 전송
 */
export async function run() {
  const today = nowKST();
  if (!isBusinessDay(today)) {
    console.log("📅 오늘은 주말 또는 공휴일이라 실행을 건너뜁니다.");
    return { statusCode: 200, body: "Skipped: not a business day" };
  }

  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    throw new Error("SLACK_WEBHOOK_URL 환경변수가 설정되지 않았습니다.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경변수가 설정되지 않았습니다.");
  }

  // 1) 멀티 소스 RSS 피드 가져오기
  const hoursToFetch = getHoursToFetch();
  console.log(`📡 뉴스 수집 중... (최근 ${hoursToFetch}시간)`);
  const items = await fetchAllNews(hoursToFetch);

  if (items.length === 0) {
    console.log("ℹ️ 새 뉴스가 없습니다.");
    return { statusCode: 200, body: "No new items" };
  }

  console.log(`📋 총 ${items.length}개 뉴스 수집`);

  // 2) AI가 Top 10 선별
  console.log("🤖 Gemini AI로 Top 10 선별 중...");
  const { important, recommended } = await selectTopNewsFromAll(items);
  console.log(`✅ 선별 완료: 🔴 ${important.length}건 · 🟡 ${recommended.length}건`);

  // 3) 🔴 주요 뉴스 원문 요약
  let summarizedImportant = important;
  if (important.length > 0) {
    console.log(`📖 주요 뉴스 ${important.length}건 원문 요약 중...`);
    summarizedImportant = await summarizeImportantNews(important);
    console.log("✅ 요약 완료");
  }

  // 4) Slack 전송
  console.log("📨 Slack으로 전송 중...");
  const payload = {
    important: summarizedImportant,
    recommended,
    totalCount: items.length,
  };
  const message = formatSlackMessage(payload);

  try {
    await sendToSlack(webhookUrl, message);
    console.log("✅ Slack 전송 완료!");
  } catch (err) {
    console.warn("⚠️ Block Kit 전송 실패, 텍스트 모드로 재시도:", err.message);
    const fallback = formatSlackText(payload);
    await sendToSlack(webhookUrl, fallback);
    console.log("✅ 텍스트 모드로 Slack 전송 완료!");
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: "Success",
      totalNews: items.length,
      important: important.length,
      recommended: recommended.length,
    }),
  };
}

export const handler = async (event, context) => {
  try {
    return await run();
  } catch (error) {
    console.error("❌ 실행 실패:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message }),
    };
  }
};
