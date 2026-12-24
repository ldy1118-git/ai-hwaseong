/**
 * LLM 이 쓴 문장에서 **원문에 없는 금액·비율·기간**을 찾는다.
 *
 * 쉬운 요약이 숫자를 지어낸 적이 있다. 「음식점 미세먼지·악취 방지시설」은
 * 원문이 최대 3,600만원인데 화면에는 「최대 5,000만원, 1년 무상 유지보수」라고
 * 나왔다. 프롬프트로 부탁만 해서는 막을 수 없어서 코드로 한 번 더 본다.
 *
 * 글자가 아니라 값으로 견준다. 「30백만원」을 「3,000만 원」으로, 「60개월」을
 * 「5년」으로 풀어 쓴 것은 맞는 말이다.
 */

const SMALL = { 천: 1000, 백: 100, 십: 10 }

/** "3천6백", "50백", "3600" → 숫자 */
function smallNumber(text) {
  let total = 0
  for (const [, n, unit] of text.matchAll(/(\d+(?:\.\d+)?)(천|백|십)?/g)) total += Number(n) * (SMALL[unit] ?? 1)
  return total
}

/** "1억 400만원", "3,600만 원", "50백만원" → 원 */
export function toWon(raw) {
  let text = raw.replace(/[,\s원]/g, '')
  let total = 0
  for (const [mark, size] of [['억', 1e8], ['만', 1e4]]) {
    const at = text.indexOf(mark)
    if (at < 0) continue
    total += smallNumber(text.slice(0, at)) * size
    text = text.slice(at + 1)
  }
  return Math.round(total + smallNumber(text))
}

const N = String.raw`\d[\d,]*(?:\.\d+)?`
const RANGE = new RegExp(`(${N})\\s*[~∼〜-]\\s*(${N})\\s*((?:천|백|십)?\\s*(?:억|만)?\\s*원|%|퍼센트|개월|년|배)`, 'g')
const MONEY = new RegExp(`(?:${N}\\s*(?:천|백|십)?\\s*(?:억|만)?\\s*)+원|${N}\\s*억(?:\\s*${N}\\s*(?:천|백)?\\s*만)?|${N}\\s*(?:천|백|십)?\\s*만(?=\\s|$|[까이정])`, 'g')
const PERCENT = new RegExp(`(${N})\\s*(?:%|퍼센트|프로(?=\\s|$|를|의))`, 'g')
const PERIOD = new RegExp(`(${N})\\s*(개월|년)`, 'g')

/** 글에 나온 숫자를 [종류:값, 원래 글자] 로 뽑는다. */
export function quantities(text) {
  // 「50~80%」는 50% 와 80% 다
  let rest = String(text ?? '').replace(RANGE, '$1$3 $2$3')
  const found = []
  const take = (pattern, toKey) => {
    rest = rest.replace(pattern, (...m) => {
      found.push([toKey(m), m[0].trim()])
      return ' '
    })
  }
  take(MONEY, m => `원:${toWon(m[0])}`)
  take(PERCENT, m => `%:${Number(m[1].replace(/,/g, ''))}`)
  take(PERIOD, m => {
    const n = Number(m[1].replace(/,/g, ''))
    // 「2026년」은 기간이 아니라 연도다
    if (m[2] === '년' && n >= 1900) return `수:${n}`
    return `개월:${m[2] === '년' ? n * 12 : n}`
  })
  for (const m of rest.matchAll(new RegExp(N, 'g'))) found.push([`수:${Number(m[0].replace(/,/g, ''))}`, m[0]])
  return found
}

/** text 에 있는데 source 에는 없는 숫자들. 비어 있으면 전부 근거가 있다. */
export function madeUpNumbers(text, source) {
  const known = new Set(quantities(source).map(([key]) => key))
  return quantities(text).filter(([key]) => !known.has(key)).map(([, raw]) => raw)
}
