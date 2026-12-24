// 쉬운 요약에서 원문에 없는 숫자를 걸러내는지 확인한다. 네트워크 없이 돈다.
//
//     node scripts/test_easy_numbers.mjs
import { toWon, madeUpNumbers } from '../project/src/utils/llm/checkNumbers.js'

const WON = [['3,600만원', 36e6], ['1억 400만원', 104e6], ['50백만원', 50e6], ['5천만 원', 5e7],
  ['3천6백만원', 36e6], ['300,000원', 3e5], ['1.5억', 15e7], ['5,000천원', 5e6]]

// [LLM 이 쓴 말, 원문, 지어낸 숫자가 있는가]
const CASES = [
  ['최대 5,000만원을 지원해요', '음식점 1개소당 최대 3,600만원 이내 지원', true],
  ['1년 무상 유지보수', '방지시설 설치 지원', true],
  ['신청만 하면 50만원 캐시백', '카드 이용금액의 3%(최대 10만원) 캐시백', true],
  ['최대 3,600만 원까지 드려요', '음식점 1개소당 최대 3,600만원 이내 지원', false],
  ['최대 3천만 원이에요', '한도 30백만원', false],
  ['60개월 동안', '최대 5년까지', false],
  ['보험료의 50%에서 80%까지', '보험료 중 50~80%를 최대 5년(60개월)까지', false],
  ['300~500만원 지원', '300만원에서 500만원', false],
  ['최대 5억까지 빌려요', '최대 5억원 한도 내 매칭융자', false],
  ['2026년 사업이에요', '2026년 음식점 지원사업', false],
  ['무료로 상담받아요', '무료 상담', false],
]

let wrong = 0
for (const [text, want] of WON) if (toWon(text) !== want) { wrong++; console.log(`✗ ${text} → ${toWon(text)}`) }
for (const [text, source, want] of CASES) {
  const found = madeUpNumbers(text, source)
  if ((found.length > 0) !== want) { wrong++; console.log(`✗ ${text} | 원문 ${source} | 찾은 것 ${found.join(', ') || '없음'}`) }
}
console.log(`${WON.length + CASES.length}가지 중 틀린 것 ${wrong}가지`)
process.exit(wrong ? 1 : 0)
