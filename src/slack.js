/**
 * Slack Incoming Webhook으로 메시지를 전송합니다.
 * @param {string} webhookUrl - Slack Incoming Webhook URL
 * @param {object} payload - { blocks } 또는 { text } 형식
 */
export async function sendToSlack(webhookUrl, payload) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Slack 전송 실패 (${response.status}): ${body}`);
  }

  return true;
}
