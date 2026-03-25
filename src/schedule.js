/**
 * 한국 공휴일 및 스케줄 관리
 *
 * 매년 초에 HOLIDAYS 배열을 업데이트하세요.
 * 음력 공휴일(설날, 추석, 부처님오신날)은 매년 날짜가 바뀝니다.
 */

// 2025~2026 한국 공휴일 (MM-DD 형식)
// 대체공휴일 포함
const HOLIDAYS = {
  2025: [
    "01-01", // 신정
    "01-28",
    "01-29",
    "01-30", // 설날 연휴
    "03-01", // 삼일절
    "05-05", // 어린이날
    "05-06", // 부처님오신날
    "06-06", // 현충일
    "08-15", // 광복절
    "10-03", // 개천절
    "10-05",
    "10-06",
    "10-07", // 추석 연휴 + 대체공휴일
    "10-09", // 한글날
    "12-25", // 성탄절
  ],
  2026: [
    "01-01", // 신정
    "02-16",
    "02-17",
    "02-18", // 설날 연휴
    "03-01", // 삼일절 (일) → 03-02 대체공휴일
    "03-02", // 대체공휴일
    "05-05", // 어린이날
    "05-24", // 부처님오신날 (일) → 05-25 대체공휴일
    "05-25", // 대체공휴일
    "06-06", // 현충일
    "08-15", // 광복절
    "09-24",
    "09-25",
    "09-26", // 추석 연휴
    "10-03", // 개천절
    "10-09", // 한글날
    "12-25", // 성탄절
  ],
};

/**
 * KST 기준 현재 시각을 반환합니다.
 */
export function nowKST() {
  return new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" })
  );
}

/**
 * 해당 날짜가 한국 공휴일인지 확인합니다.
 */
export function isHoliday(date) {
  const year = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const key = `${mm}-${dd}`;

  return (HOLIDAYS[year] || []).includes(key);
}

/**
 * 해당 날짜가 영업일(평일 + 공휴일 아닌 날)인지 확인합니다.
 */
export function isBusinessDay(date) {
  const day = date.getDay();
  if (day === 0 || day === 6) return false; // 주말
  return !isHoliday(date);
}

/**
 * 이전 영업일을 찾습니다.
 * @param {Date} date - 기준 날짜
 * @returns {Date} 이전 영업일
 */
function findPreviousBusinessDay(date) {
  const prev = new Date(date);
  do {
    prev.setDate(prev.getDate() - 1);
  } while (!isBusinessDay(prev));
  return prev;
}

/**
 * RSS에서 가져올 시간 범위를 계산합니다.
 *
 * - 오전 실행 (9:30): 전 영업일 14:00부터 지금까지
 * - 오후 실행 (14:00): 오늘 9:30부터 지금까지
 * - 월요일/공휴일 다음날: 마지막 영업일 14:00부터 지금까지
 *
 * @returns {number} 가져올 시간 수
 */
export function getHoursToFetch() {
  const now = nowKST();
  const currentHour = now.getHours();

  let prevRunTime;

  if (currentHour < 12) {
    // 오전 실행 → 전 영업일 14:00 이후 뉴스
    const prevBizDay = findPreviousBusinessDay(now);
    prevBizDay.setHours(14, 0, 0, 0);
    prevRunTime = prevBizDay;
  } else {
    // 오후 실행 → 오늘 9:30 이후 뉴스
    prevRunTime = new Date(now);
    prevRunTime.setHours(9, 30, 0, 0);
  }

  const diffMs = now.getTime() - prevRunTime.getTime();
  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));

  // 최소 5시간, 최대 120시간 (5일)
  return Math.max(5, Math.min(diffHours, 120));
}
