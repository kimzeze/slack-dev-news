/**
 * 선별된 뉴스를 Slack Block Kit 형식의 메시지로 변환합니다.
 * 🔴 주요 뉴스: 제목 + 카테고리 + 3줄 요약 + 출처 링크 (최대 5건)
 * 🟡 추천 뉴스: 제목 + 카테고리 + 출처 링크 (최대 5건)
 */
export function formatSlackMessage({ important, recommended, totalCount }) {
  const today = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `📰 Daily Tech News — ${today}`,
        emoji: true,
      },
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `${totalCount}개 뉴스 중 AI가 엄선한 *${important.length + recommended.length}건*`,
        },
      ],
    },
    { type: "divider" },
  ];

  // ━━━ 🔴 주요 뉴스 ━━━
  if (important.length > 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*━━━ 🔴 주요 뉴스 (${important.length}건) ━━━*`,
      },
    });

    for (const item of important) {
      const sourceLinks = formatSourceLinks(item.sources);
      const summaryText = (item.summaryLines || [])
        .map((line) => `• ${line}`)
        .join("\n");

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: [
            `🔴 [${item.category}] *${escapeSlackText(item.title)}*`,
            ``,
            summaryText,
            ``,
            `바로가기: ${sourceLinks}`,
          ].join("\n"),
        },
      });

      blocks.push({ type: "divider" });
    }
  }

  // ━━━ 🟡 추천 뉴스 ━━━
  if (recommended.length > 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*━━━ 🟡 추천 뉴스 (${recommended.length}건) ━━━*`,
      },
    });

    for (const item of recommended) {
      const sourceLinks = formatSourceLinks(item.sources);
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `🟡 [${item.category}] ${escapeSlackText(item.title)}\n바로가기: ${sourceLinks}`,
        },
      });
    }

    blocks.push({ type: "divider" });
  }

  // 푸터
  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: "Powered by Gemini AI | Sources: <https://news.hada.io|GeekNews> · <https://news.ycombinator.com|Hacker News>",
      },
    ],
  });

  return { blocks };
}

/**
 * 텍스트 폴백 버전
 */
export function formatSlackText({ important, recommended, totalCount }) {
  const today = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  let text = `📰 *Daily Tech News — ${today}*\n`;
  text += `${totalCount}개 뉴스 중 AI가 엄선한 ${important.length + recommended.length}건\n\n`;

  if (important.length > 0) {
    text += `━━━ *🔴 주요 뉴스* ━━━\n\n`;
    for (const item of important) {
      const sourceLinks = formatSourceLinks(item.sources);
      text += `🔴 [${item.category}] *${escapeSlackText(item.title)}*\n\n`;
      if (item.summaryLines) {
        text += item.summaryLines.map((l) => `• ${l}`).join("\n") + "\n\n";
      }
      text += `바로가기: ${sourceLinks}\n━━━━━━━━━━━━━━━━━━━━\n\n`;
    }
  }

  if (recommended.length > 0) {
    text += `━━━ *🟡 추천 뉴스* ━━━\n\n`;
    for (const item of recommended) {
      const sourceLinks = formatSourceLinks(item.sources);
      text += `🟡 [${item.category}] ${escapeSlackText(item.title)}\n바로가기: ${sourceLinks}\n\n`;
    }
  }

  return { text };
}

function formatSourceLinks(sources) {
  return sources.map((s) => `<${s.url}|${s.name}>`).join(" · ");
}

function escapeSlackText(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
