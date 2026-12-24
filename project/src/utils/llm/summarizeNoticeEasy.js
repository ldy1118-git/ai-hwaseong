import { generateText } from './llmProvider.js'
import { madeUpNumbers } from './checkNumbers.js'

const MOCK = localStorage.getItem('mars-mock') === 'true'

export const MOCK_EASY_SUMMARY = {
  what: '이 사업은 화성시 소상공인 사장님들이 안정적으로 가게를 운영할 수 있도록 은행보다 훨씬 낮은 이자로 돈을 빌려주는 프로그램이에요! 자격만 되면 최대 3천만 원까지 빌릴 수 있고, 화성시 소상공인지원센터에서 도와드린답니다.',
  benefits: [
    '최대 3천만 원 저금리 융자 지원',
    '일반 은행 대출보다 낮은 이자율 적용',
    '화성시 소상공인이라면 누구나 신청 가능',
  ],
  caution: '업력 1년 이상인 사업장만 신청할 수 있으니, 창업 초기라면 다른 지원사업을 알아보세요!',
}

async function delayMs(ms) { return new Promise(r => setTimeout(r, ms)) }

/**
 * 기업마당 요약은 `<사업 설명> ☞ <지원대상> ☞ <지원내용>` 으로 고정돼 있다.
 * 나눠서 이름을 붙여 줘야 LLM 이 대상 조건을 혜택으로 섞어 쓰지 않는다.
 */
export function noticeParts(summary) {
  const [intro = '', target = '', ...support] = String(summary ?? '').split('☞').map(t => t.trim())
  return { intro, target, support: support.join(' ') }
}

/** LLM 에 보낼 글. 결과에 나온 숫자의 근거도 여기서 찾는다. */
export function buildEasyPrompt(item) {
  const met = (item.condition_results ?? [])
    .filter(c => c.status === '충족')
    .map(c => c.detail)
    .join('\n')
  const { intro, target, support } = noticeParts(item.summary)

  const systemPrompt = `당신은 화성시 소상공인을 위한 AI 경영동행 서비스의 캐릭터 마이다(Mar-DA)입니다.
복잡한 지원사업 공고를 소상공인 사장님이 1분 만에 이해할 수 있도록 쉽게 정리하는 것이 특기예요.

규칙:
1. 행정용어(융자, 지원한도, 과세표준 등)는 최소화하고, 꼭 써야 할 때는 괄호로 쉬운 말을 덧붙이세요.
2. "~해요", "~랍니다", "~드려요" 처럼 친근하고 따뜻한 말투를 쓰세요.
3. 금액·기간·비율·날짜는 공고에 적힌 숫자만 그대로 옮기세요. 적혀 있지 않으면 숫자를 쓰지 마세요. 계산해서 새 숫자를 만들지도 마세요.
4. benefits 에는 공고에 적힌 지원내용만 쓰세요. 하나뿐이면 하나만 쓰고, 없는 혜택을 채워 넣지 마세요.
5. 지원대상에 지역·업종 같은 제한이 있으면 caution 에 꼭 알려주세요.
6. what은 2~3문장, 너무 길지 않게 써주세요.`

  const userPrompt = `아래 지원사업 공고를 보고 사장님이 바로 이해할 수 있게 정리해주세요.

공고명: ${item.notice_title}
사업 설명: ${intro || '내용 없음'}
${target ? `지원대상: ${target}\n` : ''}${support ? `지원내용: ${support}\n` : ''}소관기관: ${item.organizer ?? ''}
수행기관: ${item.operator ?? ''}
${met ? `\n사장님이 이미 충족한 조건:\n${met}` : ''}

다음 JSON 형식으로만 답해주세요:
{
  "what": "이 사업이 무엇인지 2~3문장 쉬운 설명 (~해요 말투)",
  "benefits": ["공고에 적힌 지원내용 (1~3개)"],
  "caution": "주의할 점 한 문장 (없으면 null)"
}`
  return { systemPrompt, userPrompt }
}

const CHECK_NOTICE = '금액과 기간은 공고문에서 한 번 더 확인해 주세요.'

/**
 * 원문에 없는 숫자가 든 문장을 뺀다. 고쳐 쓰지는 않는다 — 맞는 숫자가
 * 무엇인지 여기서는 알 수 없다. 혜택이 하나도 안 남으면 공고의 지원내용을
 * 그대로 보여준다. 딱딱해도 틀린 금액보다 낫다.
 */
export function dropMadeUp(easy, source, summary) {
  const grounded = text => madeUpNumbers(text, source).length === 0
  const { intro, support } = noticeParts(summary)

  const sentences = String(easy.what ?? '').match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)|[.!?]+/g) ?? []
  const benefits = (easy.benefits ?? []).filter(b => typeof b === 'string' && b.trim())
  const keptWhat = sentences.filter(grounded).join('').trim()
  const kept = benefits.filter(grounded)
  const caution = easy.caution && grounded(easy.caution) ? easy.caution : null
  const dropped = sentences.length + benefits.length > sentences.filter(grounded).length + kept.length ||
    Boolean(easy.caution && !caution)

  return {
    what: keptWhat || intro,
    benefits: kept.length ? kept : support ? support.split(/\s-\s/).slice(0, 3).map(t => t.trim()).filter(Boolean) : [],
    caution: caution ?? (dropped ? CHECK_NOTICE : null),
  }
}

/**
 * 공고 하나를 받아 사장님이 바로 이해할 수 있는 쉬운 설명으로 바꿔준다.
 * @param {object} item - fetchMatches 결과 한 건
 * @returns {{ what: string, benefits: string[], caution: string|null }}
 */
export async function summarizeNoticeEasy(item) {
  if (MOCK) { await delayMs(1000); return MOCK_EASY_SUMMARY }

  const { systemPrompt, userPrompt } = buildEasyPrompt(item)
  const text = await generateText({ systemPrompt, userPrompt, jsonMode: true })
  let easy
  try {
    easy = JSON.parse(text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim())
  } catch {
    easy = { what: text, benefits: [], caution: null }
  }
  return dropMadeUp(easy, userPrompt, item.summary)
}
