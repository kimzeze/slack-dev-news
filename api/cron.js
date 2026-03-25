import { run } from "../src/index.js";

/**
 * Vercel Serverless Function
 * Vercel Cron 또는 외부 호출로 트리거됩니다.
 */
export default async function handler(req, res) {
  // Vercel Cron은 GET으로 호출됨
  // 보안: CRON_SECRET 환경변수로 인증 (선택)
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers["authorization"];
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  try {
    const result = await run();
    return res.status(200).json(JSON.parse(result.body));
  } catch (error) {
    console.error("❌ 실행 실패:", error);
    return res.status(500).json({ error: error.message });
  }
}
