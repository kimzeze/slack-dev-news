import Parser from "rss-parser";

const FEEDS = [
  { name: "GeekNews", url: "http://feeds.feedburner.com/geeknews-feed", tag: "GN" },
  { name: "Hacker News", url: "https://hnrss.org/frontpage", tag: "HN" },
];

/**
 * 여러 RSS 피드에서 뉴스를 수집하고 중복을 제거합니다.
 * @param {number} hoursAgo - 몇 시간 이내의 글만 가져올지 (기본 24시간)
 * @returns {Promise<Array<{title: string, link: string, summary: string, pubDate: string, sources: Array<{name: string, tag: string, url: string}>}>>}
 */
export async function fetchAllNews(hoursAgo = 24) {
  const parser = new Parser({
    customFields: {
      item: [["content", "contentHtml"]],
    },
  });

  const cutoff = Date.now() - hoursAgo * 60 * 60 * 1000;
  const allItems = [];

  // 모든 피드를 병렬로 가져오기
  const results = await Promise.allSettled(
    FEEDS.map(async (feed) => {
      try {
        const parsed = await parser.parseURL(feed.url);
        return parsed.items
          .filter((item) => {
            const pubDate = new Date(item.pubDate || item.isoDate).getTime();
            return pubDate >= cutoff;
          })
          .map((item) => {
            // GeekNews: guid가 topic?id= URL, link는 원본 외부 URL
            const topicUrl =
              feed.tag === "GN" && item.guid?.includes("news.hada.io/topic")
                ? item.guid
                : null;
            return {
              title: item.title?.trim() || "(제목 없음)",
              link: item.link || "",
              topicUrl, // GeekNews 한국어 요약 페이지 URL
              summary: stripHtml(item.contentHtml || item.contentSnippet || ""),
              pubDate: item.pubDate || item.isoDate || "",
              source: {
                name: feed.name,
                tag: feed.tag,
                url: topicUrl || item.link || "",
              },
            };
          });
      } catch (err) {
        console.warn(`⚠️ ${feed.name} RSS 가져오기 실패:`, err.message);
        return [];
      }
    })
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      allItems.push(...result.value);
    }
  }

  // 중복 제거: 같은 원본 URL을 가리키는 뉴스를 하나로 합침
  const deduped = deduplicateNews(allItems);

  console.log(
    `  📊 소스별: ${FEEDS.map((f) => {
      const count = allItems.filter((i) => i.source.tag === f.tag).length;
      return `${f.name} ${count}건`;
    }).join(", ")} → 중복 제거 후 ${deduped.length}건`
  );

  return deduped;
}

/**
 * 제목 유사도 기반으로 중복 뉴스를 병합합니다.
 * 같은 뉴스가 여러 소스에 있으면 sources 배열로 합칩니다.
 */
function deduplicateNews(items) {
  const merged = [];

  for (const item of items) {
    const normalizedTitle = normalizeTitle(item.title);
    const existing = merged.find(
      (m) => normalizeTitle(m.title) === normalizedTitle || m.link === item.link
    );

    if (existing) {
      // 이미 있으면 소스만 추가
      if (!existing.sources.some((s) => s.tag === item.source.tag)) {
        existing.sources.push(item.source);
      }
      // GeekNews topicUrl 보존
      if (item.topicUrl && !existing.topicUrl) {
        existing.topicUrl = item.topicUrl;
      }
    } else {
      merged.push({
        title: item.title,
        link: item.link,
        topicUrl: item.topicUrl || null,
        summary: item.summary,
        pubDate: item.pubDate,
        sources: [item.source],
      });
    }
  }

  return merged;
}

/**
 * 제목을 정규화하여 비교합니다.
 */
function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, "")
    .trim();
}

/**
 * HTML 태그를 제거하고 텍스트만 추출합니다.
 */
function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}
