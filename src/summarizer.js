import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * 🔴 높음 뉴스의 원문을 가져와서 3줄 요약을 생성합니다.
 * @param {Array} importantItems - 중요도 "높음"인 뉴스 항목들
 * @returns {Promise<Array>} 각 항목에 summaryLines 필드가 추가된 배열
 */
export async function summarizeImportantNews(importantItems) {
  if (importantItems.length === 0) return [];

  // 원문을 병렬로 가져오기 (GeekNews topic 페이지 우선)
  const itemsWithContent = await Promise.all(
    importantItems.map(async (item) => {
      const content = await fetchArticleContent(item);
      return { ...item, articleContent: content };
    })
  );

  // 모든 높음 뉴스를 한번에 요약 요청
  const summaries = await generateSummaries(itemsWithContent);

  return itemsWithContent.map((item, i) => ({
    ...item,
    summaryLines: summaries[i] || [
      "요약을 생성할 수 없습니다.",
    ],
  }));
}

/**
 * 뉴스 항목의 본문 콘텐츠를 가져옵니다.
 * GeekNews 소스가 있으면 topic?id= 페이지(한국어 요약)를 우선 사용합니다.
 */
async function fetchArticleContent(item) {
  // GeekNews topic?id= 페이지에서 한국어 요약을 우선 가져옴
  if (item.topicUrl) {
    const gnContent = await fetchUrl(item.topicUrl);
    if (gnContent.length > 100) {
      return gnContent;
    }
  }

  // GeekNews가 없거나 실패하면 원문 URL에서 가져옴
  const content = await fetchUrl(item.link);
  return content;
}

/**
 * URL에서 텍스트를 가져옵니다.
 */
async function fetchUrl(url) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GeekNewsBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) return "";

    const html = await response.text();
    return extractMainText(html).slice(0, 3000);
  } catch (err) {
    console.warn(`  ⚠️ 원문 가져오기 실패 (${url}):`, err.message);
    return "";
  }
}

/**
 * HTML에서 주요 텍스트를 추출합니다.
 */
function extractMainText(html) {
  // script, style, nav, header, footer 제거
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "");

  // 모든 HTML 태그 제거
  text = text.replace(/<[^>]*>/g, " ");

  // HTML 엔티티 디코딩
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");

  // 공백 정리
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

/**
 * Gemini로 여러 기사를 한번에 3줄 요약합니다.
 */
async function generateSummaries(items) {
  const articlesText = items
    .map((item, i) => {
      const content = item.articleContent || item.summary || "(내용 없음)";
      return `[기사 ${i}] 제목: ${item.title}\n내용: ${content}`;
    })
    .join("\n\n---\n\n");

  const prompt = `다음 기술 뉴스 기사들을 각각 한국어로 3줄 요약해주세요.
각 줄은 핵심 정보를 담은 완결된 문장이어야 합니다.
독자는 한국 개발자입니다.

${articlesText}

## 응답 형식
반드시 아래 JSON 배열 형식으로만 응답하세요.
[
  {"index": 0, "lines": ["첫 번째 줄", "두 번째 줄", "세 번째 줄"]},
  ...
]`;

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: { responseMimeType: "application/json" },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    const jsonStr = text.replace(/```json\s*|```/g, "").trim();
    const parsed = JSON.parse(jsonStr);

    return parsed.map((s) => s.lines || ["요약 생성 실패"]);
  } catch (error) {
    console.error("요약 생성 실패:", error.message);
    return items.map(() => ["요약을 생성할 수 없습니다."]);
  }
}
