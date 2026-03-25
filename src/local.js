import "dotenv/config";
import { run } from "./index.js";

/**
 * 로컬에서 직접 실행하여 테스트합니다.
 *
 * 사용법:
 *   GEMINI_API_KEY=AIza... SLACK_WEBHOOK_URL=https://hooks.slack.com/... node src/local.js
 */
async function main() {
  console.log("🚀 GeekNews Slack Bot - 로컬 실행\n");

  try {
    const result = await run();
    console.log("\n📊 실행 결과:", result.body);
  } catch (error) {
    console.error("\n❌ 에러:", error.message);
    process.exit(1);
  }
}

main();
