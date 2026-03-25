import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const CATEGORIES = {
  "AI/ML": "인공지능, 머신러닝, LLM, 딥러닝, 생성형 AI 관련",
  "보안": "보안 취약점, 해킹, 프라이버시, 암호화 관련",
  "인프라/DevOps": "클라우드, 서버, 컨테이너, CI/CD, 네트워크 관련",
  "개발 도구": "IDE, 프레임워크, 라이브러리, 프로그래밍 언어, 개발 생산성 관련",
  "스타트업/비즈니스": "스타트업, 인수합병, 투자, 비즈니스 전략, 수익화 관련",
  "웹/프론트엔드": "웹 개발, 브라우저, CSS, JavaScript, UI/UX 관련",
  "모바일/앱": "iOS, Android, 모바일 앱 개발 관련",
  "데이터/백엔드": "데이터베이스, API, 백엔드 아키텍처, 데이터 엔지니어링 관련",
  "과학/기술": "하드웨어, 과학, 연구, 오픈소스, 기술 트렌드 관련",
  "기타": "위 카테고리에 해당하지 않는 항목",
};

/**
 * Gemini API를 사용하여 뉴스 목록에서 Top 10을 선별합니다.
 *
 * - 🔴 주요 뉴스: 최대 5건 (업계 전반에 영향을 주는 뉴스)
 * - 🟡 추천 뉴스: 최대 5건 (생산성, 보안, 유용한 도구 등 개발자에게 매력적인 뉴스)
 *
 * @param {Array} items - 전체 뉴스 항목
 * @returns {Promise<{important: Array, recommended: Array}>}
 */
export async function selectTopNews(items) {
  if (items.length === 0) return { important: [], recommended: [] };

  const newsListText = items
    .map((item, i) => {
      const sourceTags = item.sources.map((s) => s.tag).join(", ");
      return `[${i}] 제목: ${item.title}\n    요약: ${item.summary}\n    출처: ${sourceTags}`;
    })
    .join("\n\n");

  const categoryList = Object.entries(CATEGORIES)
    .map(([name, desc]) => `- "${name}": ${desc}`)
    .join("\n");

  const prompt = `당신은 한국 개발자를 위한 기술 뉴스 큐레이터입니다.
아래 뉴스 목록에서 가장 중요하고 매력적인 뉴스 **최대 10건**을 선별해주세요.

## 독자 프로필 (선별 시 반드시 고려)
독자의 기술 스택:
- Backend: Django(DRF), Django ORM, Celery, Redis, SQLite3, Amazon S3
- Frontend: Next.js, TypeScript, Vercel, TanStack Query, Zustand, Tailwind CSS
- 협업: GitHub, Slack
- 관심사: AI 도구를 활용한 개발 생산성 향상, 새로운 생산성 도구/방법론

→ 이 스택과 직접 관련된 뉴스는 가산점을 부여하세요.
→ AI 코딩 도구, 개발 생산성 도구, 워크플로우 개선 관련 뉴스도 우대하세요.

## 선별 기준

### 🔴 주요 뉴스 (최대 5건)
업계 전반에 큰 영향을 주는 뉴스만 엄선하세요:
- 주요 제품/서비스의 출시, 종료, 대규모 변경
- 심각한 보안 취약점, 공급망 공격
- 대형 인수합병, 패러다임을 바꾸는 기술 발표
- 여러 소스(GN, HN)에서 동시에 언급된 뉴스는 화제성이 높으므로 우선 선택
- 독자 기술 스택(Django, Next.js, Vercel 등)에 직접 영향을 주는 뉴스는 우선 선택

### 🟡 추천 뉴스 (최대 5건)
개발자에게 실질적으로 유용하거나 매력적인 뉴스를 선별하세요:
- 생산성을 높여주는 새 AI 도구/라이브러리/방법론
- 독자 기술 스택 관련 업데이트, 팁, 가이드
- 알아두면 좋은 보안 이슈
- 흥미로운 기술 트렌드, 실용적인 가이드
- 채용 공고, 단순 의견글, 가벼운 재미 위주 소식은 제외

## 뉴스 목록
${newsListText}

## 카테고리 (각 뉴스에 하나 지정)
${categoryList}

## 응답 형식
반드시 아래 JSON 형식으로만 응답하세요. 다른 텍스트는 포함하지 마세요.
{
  "important": [
    {"index": 0, "category": "카테고리명"},
    ...
  ],
  "recommended": [
    {"index": 5, "category": "카테고리명"},
    ...
  ]
}`;

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: { responseMimeType: "application/json" },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const jsonStr = text.replace(/```json\s*|```/g, "").trim();
    const selection = JSON.parse(jsonStr);

    const important = (selection.important || []).slice(0, 5).map((s) => ({
      ...items[s.index],
      category: s.category || "기타",
    }));

    const recommended = (selection.recommended || []).slice(0, 5).map((s) => ({
      ...items[s.index],
      category: s.category || "기타",
    }));

    return { important, recommended };
  } catch (error) {
    console.error("AI 선별 실패:", error.message);
    // 실패 시 앞에서 5+5건 기본 선택
    return {
      important: items.slice(0, 5).map((item) => ({ ...item, category: "기타" })),
      recommended: items.slice(5, 10).map((item) => ({ ...item, category: "기타" })),
    };
  }
}

/**
 * 뉴스가 많으면 배치로 나눠서 선별합니다.
 * 각 배치에서 후보를 뽑고, 최종적으로 다시 선별합니다.
 */
const BATCH_SIZE = 35;

export async function selectTopNewsFromAll(items) {
  if (items.length <= BATCH_SIZE) {
    return selectTopNews(items);
  }

  console.log(`  📦 ${items.length}건을 ${Math.ceil(items.length / BATCH_SIZE)}개 배치로 1차 선별`);

  // 1차: 각 배치에서 후보 선별
  const candidates = [];
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    console.log(`  🔄 배치 ${batchNum} (${batch.length}건)...`);
    const result = await selectTopNews(batch);
    candidates.push(...result.important, ...result.recommended);
  }

  // 2차: 후보들 중에서 최종 Top 10 선별
  console.log(`  🔄 후보 ${candidates.length}건에서 최종 선별...`);
  return selectTopNews(candidates);
}
