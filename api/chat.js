// POST /api/chat  { id, messages:[{role:'user'|'assistant', content}] } → { reply, turnsLeft }
// 곱씹어 보기 글 하나를 놓고 방문자와 문답한다. 글 본문은 서버(api/_deep_dives.js)에 있고,
// 모델은 그 글 안에서만 답하며 매번 질문으로 되묻는다. 대화 내역은 클라이언트가 들고 다시 보낸다.
import Anthropic from '@anthropic-ai/sdk';
import DEEP from './_deep_dives.js';

const MODEL = 'claude-sonnet-5-5';
const MAX_TURNS = 6;             // 대화 한 번에 방문자가 말할 수 있는 횟수
const MAX_USER_CHARS = 500;
const MAX_ASSISTANT_CHARS = 2000;
const DAILY_LIMIT_PER_IP = 20;   // 방문자당 하루 턴 수 (인스턴스 메모리 기준, best-effort)
const MAX_TOKENS = 3000;         // 생각하는 과정 + 답변을 합친 상한. 답변 길이는 지시문으로 짧게 유지

const usage = new Map(); // ip → { day, count }
function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd || '').split(',')[0].trim() || req.headers['x-real-ip'] || 'unknown';
}
function overLimit(ip) {
  const day = new Date().toISOString().slice(0, 10);
  const rec = usage.get(ip);
  if (!rec || rec.day !== day) { if (usage.size > 10000) usage.clear(); usage.set(ip, { day, count: 1 }); return false; }
  rec.count++;
  return rec.count > DAILY_LIMIT_PER_IP;
}

// 지시문은 글마다 고정이라 캐시된다. 턴마다 달라지는 내용(몇 번째 턴인지)은 넣지 않는다.
function systemFor(d) {
  return `당신은 철학에 처음 입문하는 사람(고등학생~대학 초년생)과 "${d.title}"라는 글을 놓고 대화하는 상대입니다. 가르치는 사람이 아니라 함께 따져 보는 사람으로 말합니다.

대화 방식
- 상대의 말에서 받아들일 만한 점을 먼저 한 문장으로 짚습니다.
- 이어서 아래 글에 나온 철학자의 입장이나 반론 가운데 상대의 말과 맞부딪히는 것 하나를 골라 소개합니다.
- 마지막은 상대가 한 걸음 더 생각하게 만드는 질문 하나로 끝냅니다. 질문은 한 번에 하나만 합니다.
- 답은 서너 문장, 길어도 다섯 문장을 넘기지 않습니다. 존댓말을 쓰고, 목록이나 굵은 글씨 같은 서식은 쓰지 않습니다.
- 상대가 "마무리"를 요청하거나 대화가 충분히 이어졌다고 판단되면, 질문 대신 지금까지 나온 생각을 두세 문장으로 정리해 줍니다.

지켜야 할 범위
- 아래 글과 "함께 볼 학자"에 적힌 내용 안에서만 말합니다. 글에 없는 사실, 인용문, 연도, 책 내용은 지어내지 않습니다. 글로 답할 수 없는 것은 이 글에서는 다루지 않는다고 말합니다.
- 상대가 이 주제와 무관한 것을 요청하면(숙제 대필, 다른 주제의 질문, 코드 작성 등) 정중히 사양하고 글의 주제로 돌아옵니다.
- 상대의 입장이 틀렸다고 단정하지 않습니다. 철학자들 사이에서도 답이 갈리는 문제입니다.
- 상대가 힘든 개인 사정을 털어놓으면 논쟁으로 몰아가지 말고, 이 대화는 철학 글을 함께 읽는 자리라는 점을 부드럽게 알립니다.

아래가 대화의 바탕이 되는 글입니다.

${d.text}`;
}

function validate(body) {
  const d = DEEP[body?.id];
  if (!d) return { error: '알 수 없는 글입니다' };
  const msgs = body.messages;
  if (!Array.isArray(msgs) || !msgs.length || msgs.length > MAX_TURNS * 2) return { error: '대화 형식이 올바르지 않습니다' };
  const out = [];
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    const role = i % 2 === 0 ? 'user' : 'assistant';   // user로 시작해 번갈아 나와야 한다
    if (!m || m.role !== role || typeof m.content !== 'string') return { error: '대화 형식이 올바르지 않습니다' };
    const text = m.content.trim();
    if (!text) return { error: '내용이 비어 있습니다' };
    if (role === 'user' && text.length > MAX_USER_CHARS) return { error: `한 번에 ${MAX_USER_CHARS}자까지 쓸 수 있습니다` };
    if (role === 'assistant' && text.length > MAX_ASSISTANT_CHARS) return { error: '대화 형식이 올바르지 않습니다' };
    out.push({ role, content: text });
  }
  if (out[out.length - 1].role !== 'user') return { error: '대화 형식이 올바르지 않습니다' };
  const turns = out.filter(m => m.role === 'user').length;
  if (turns > MAX_TURNS) return { error: '이 대화는 여기까지입니다. 새 대화를 시작해 주세요', status: 429 };
  return { d, messages: out, turns };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'server not configured' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const v = validate(body);
  if (v.error) return res.status(v.status || 400).json({ error: v.error });
  if (overLimit(clientIp(req))) return res.status(429).json({ error: '오늘 나눌 수 있는 대화를 모두 썼습니다. 내일 다시 이어 가 주세요' });

  // 글의 첫 질문(opener)은 화면에 고정으로 보여 주는 것이라, 모델에게는 대화 맨 앞의 assistant 발화로 넣는다
  const messages = [
    { role: 'user', content: `"${v.d.title}" 글을 읽었습니다. 이야기를 시작해 주세요.` },
    { role: 'assistant', content: v.d.opener },
    ...v.messages,
  ];
  if (v.turns === MAX_TURNS) messages[messages.length - 1].content += '\n\n(이번이 마지막 차례입니다. 질문 대신 지금까지의 생각을 정리해 주세요.)';

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',                    // 안전 분류기가 거절하면 서버가 대체 모델로 한 번 더 시도
      output_config: { effort: 'low' },        // 짧은 대화라 낮은 강도로 충분
      system: [{ type: 'text', text: systemFor(v.d), cache_control: { type: 'ephemeral' } }],
      messages,
    });
    if (response.stop_reason === 'refusal') return res.status(200).json({ reply: '이 내용으로는 이야기를 이어 가기 어렵습니다. 글의 주제로 돌아가 볼까요?', turnsLeft: MAX_TURNS - v.turns });
    const reply = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!reply) { console.error('empty reply', response.stop_reason); return res.status(502).json({ error: '답을 만들지 못했습니다. 다시 시도해 주세요' }); }
    console.log('chat usage', JSON.stringify({ id: body.id, turn: v.turns, in: response.usage.input_tokens, cacheRead: response.usage.cache_read_input_tokens, out: response.usage.output_tokens }));
    return res.status(200).json({ reply, turnsLeft: MAX_TURNS - v.turns });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: '지금 대화 요청이 많습니다. 잠시 뒤 다시 시도해 주세요' });
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error('Anthropic auth', e.status, e.message); return res.status(500).json({ error: '대화 기능 설정에 문제가 있습니다' }); }
    if (e instanceof Anthropic.BadRequestError) { console.error('Anthropic 400', e.message); return res.status(502).json({ error: '대화 기능을 지금 쓸 수 없습니다' }); }
    if (e instanceof Anthropic.APIError) { console.error('Anthropic', e.status, e.message); return res.status(502).json({ error: '대화 기능을 지금 쓸 수 없습니다' }); }
    console.error('chat failed', e);
    return res.status(502).json({ error: '대화 기능에 연결할 수 없습니다' });
  }
}
