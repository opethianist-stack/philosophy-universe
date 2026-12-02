// index.html의 데이터(RAW·EXTRA·TRAD_KO·TRAD_INFO·TOPIC_ROUTES·READINGS)에서 검색 문서를 만들고
// Google Gemini 임베딩(gemini-embedding-001)을 받아 embeddings.json으로 저장한다.
// 증분 방식: 기존 embeddings.json에 있고 텍스트가 그대로인 문서는 다시 요청하지 않는다.
// 무료 등급은 문서 한 건을 요청 한 번으로 세고 하루 요청 수에 한도가 있어서(전체 재생성 = 문서 수만큼 소모),
// 새로 추가되거나 내용이 바뀐 문서만 보낸다. 일일 한도에 걸리면 거기까지 저장하고 끝낸다.
// 실행: node --env-file=.env scripts/generate_embeddings.js [--all] [--adopt]
//   --all    전부 다시 임베딩 (모델·차원을 바꿨을 때)
//   --adopt  해시가 없는 기존 문서를 '변경 없음'으로 받아들여 해시만 기록 (요청 없음)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODEL = 'gemini-embedding-001';
const DIMENSIONS = 1536;          // api/search.js와 같아야 함
const BATCH = 20;
const TOKENS_PER_MINUTE = 20000;  // 무료 등급 한도보다 낮게 잡은 목표치
const DECIMALS = 6;

const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// `const NAME = {...}` / `[...]` 리터럴을 괄호 짝으로 잘라 평가
function grab(name) {
  const start = html.indexOf('const ' + name);
  if (start < 0) throw new Error(name + ' not found in index.html');
  let i = html.indexOf('=', start) + 1;
  while (/\s/.test(html[i])) i++;
  const open = html[i], close = open === '{' ? '}' : ']';
  let depth = 0, quote = null, esc = false, j = i;
  for (; j < html.length; j++) {
    const c = html[j];
    if (quote) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) break;
  }
  return new Function('return (' + html.slice(i, j + 1) + ');')();
}

const RAW = grab('RAW');
const EXTRA = grab('EXTRA');
const TRAD_KO = grab('TRAD_KO');
const TRAD_INFO = grab('TRAD_INFO');
const TOPIC_ROUTES = grab('TOPIC_ROUTES');
const READINGS = grab('READINGS');

// index.html의 buildDeepIndex()와 같은 필드 구성
const join = (...xs) => xs.flat().filter(Boolean).join('\n');
const docs = [];

RAW.n.forEach(n => {
  const [id, name, life, , , , , summary, q, themes, works] = n;
  const trad = n[13];
  const ex = EXTRA[id] || {};
  docs.push({
    type: 'philosopher', id, title: name,
    meta: life + ' · ' + (TRAD_KO[trad] || trad),
    snippet: ex.hook || summary || '',
    text: join(name + ' (' + (TRAD_KO[trad] || trad) + ', ' + life + ')', ex.hook, summary, q, ex.problem,
      (themes || '').split('|').join(', '), ex.metaphor, (works || '').split('|').join(', ')),
  });
});

Object.entries(TRAD_KO).forEach(([id, koName]) => {
  const info = TRAD_INFO[id] || {};
  docs.push({
    type: 'tradition', id, title: koName,
    meta: (info.reps || []).slice(0, 3).join(', '),
    snippet: info.meaning || info.era || '',
    text: join('사조: ' + koName, info.q, info.meaning, info.era,
      '대표 인물: ' + (info.reps || []).join(', '), info.metaphor),
  });
});

TOPIC_ROUTES.forEach(t => {
  docs.push({
    type: 'topic', id: t.id, title: t.title,
    meta: (t.shortTitle || '') + ' · ' + (t.routes || []).length + '개 하위 항로',
    snippet: t.framing || '',
    text: join(t.title, t.shortTitle, t.framing, t.questions,
      (t.keywords || []).join(', '), (t.tags || []).join(', '),
      (t.routes || []).map(r => join(r.title, r.guidingQuestion, r.summary))),
  });
});

// 도서: 항로별 추천 도서 한 권이 문서 하나. id는 '항로 id:제목'(화면에서 READINGS의 책을 다시 찾는 열쇠).
// 본문은 책 소개(note)를 중심으로 두고 항로는 제목만 붙인다. 항로 설명까지 넣으면 같은 항로의 책들이 서로 구별되지 않는다.
const nameOf = Object.fromEntries(RAW.n.map(n => [n[0], n[1]]));
Object.entries(READINGS).forEach(([topicId, list]) => {
  const t = TOPIC_ROUTES.find(x => x.id === topicId);
  if (!t) throw new Error('READINGS의 항로를 찾을 수 없음: ' + topicId);
  list.forEach(b => {
    const who = (b.about || []).map(id => nameOf[id]).filter(Boolean);
    docs.push({
      type: 'reading', id: topicId + ':' + b.title, title: b.title,
      meta: b.author + (b.translator ? ' · ' + b.translator + ' 옮김' : '') + ' · ' + b.publisher + ' · ' + b.year,
      snippet: b.note || '',
      text: join('도서: ' + b.title + ' (' + b.author + ' 지음, ' + b.level + ' ' + b.kind + ')', b.note,
        '주제: ' + t.title + (t.shortTitle ? ' (' + t.shortTitle + ')' : ''),
        who.length ? '다루는 학자: ' + who.join(', ') : ''),
    });
  });
});

// ── 증분: 기존 파일과 비교해 다시 임베딩할 문서만 고른다 ──
const file = path.join(ROOT, 'embeddings.json');
const ALL = process.argv.includes('--all'), ADOPT = process.argv.includes('--adopt');
const hashOf = d => createHash('sha256').update(d.title + '\n' + d.text).digest('hex').slice(0, 16);
let prev = new Map();
if (!ALL && existsSync(file)) {
  const old = JSON.parse(readFileSync(file, 'utf8'));
  if (old.model === MODEL && old.dimensions === DIMENSIONS) old.docs.forEach(d => prev.set(d.type + ':' + d.id, d));
  else console.warn('기존 파일의 모델·차원이 달라 전부 다시 만듭니다.');
}
let reused = 0, adopted = 0;
docs.forEach(d => {
  d.hash = hashOf(d);
  const o = prev.get(d.type + ':' + d.id);
  if (!o || !Array.isArray(o.embedding) || o.embedding.length !== DIMENSIONS) return;
  if (o.hash === d.hash) { d.embedding = o.embedding; reused++; }
  else if (!o.hash && ADOPT) { d.embedding = o.embedding; adopted++; }
});
const todo = docs.filter(d => !d.embedding);
console.log(`문서 ${docs.length}개: 재사용 ${reused}` + (adopted ? `, 해시만 기록 ${adopted}` : '') + `, 새로 임베딩 ${todo.length}` + (todo.length && todo.length <= 12 ? ' (' + todo.map(d => d.title).join(', ') + ')' : ''));

function save() {
  const done = docs.filter(d => d.embedding);
  const out = {
    provider: 'google-gemini', model: MODEL, dimensions: DIMENSIONS, count: done.length,
    generated: new Date().toISOString(),
    docs: done.map(({ type, id, title, meta, snippet, hash, embedding }) => ({ type, id, title, meta, snippet, hash, embedding })),
  };
  writeFileSync(file, JSON.stringify(out));
  const byType = done.reduce((a, d) => ((a[d.type] = (a[d.type] || 0) + 1), a), {});
  const missing = docs.length - done.length;
  console.log(`저장: ${done.length}개 문서 ${JSON.stringify(byType)}, ${(readFileSync(file).length / 1e6).toFixed(2)}MB` + (missing ? ` (미완료 ${missing}개: ${docs.filter(d => !d.embedding).map(d => d.title).join(', ')})` : ''));
}

const key = process.env.GEMINI_API_KEY;
if (todo.length && !key) {
  console.error('GEMINI_API_KEY가 없습니다. .env에 넣고 `npm run embed`로 실행하세요.');
  process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
// 한국어는 대략 1.5자당 1토큰으로 보수적으로 추정 (속도 조절용)
const estimateTokens = texts => Math.ceil(texts.reduce((n, t) => n + t.length, 0) / 1.5);

async function embed(batch) {
  const body = JSON.stringify({
    requests: batch.map(d => ({
      model: 'models/' + MODEL,
      content: { parts: [{ text: d.text }] },
      taskType: 'RETRIEVAL_DOCUMENT',
      title: d.title,
      outputDimensionality: DIMENSIONS,
    })),
  });
  for (let attempt = 1; ; attempt++) {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body,
      signal: AbortSignal.timeout(90000),
    });
    if (resp.ok) {
      const data = await resp.json();
      return data.embeddings.map(e => e.values);
    }
    const text = await resp.text();
    if (resp.status === 429) {
      // 일일 한도(PerDay)이거나 대기 시간이 길면 기다리지 않고 중단 신호를 던진다
      const d = text.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
      if (/PerDay/.test(text) || (d && +d[1] > 180)) {
        const e = new Error('일일 한도 초과' + (d ? ` (약 ${Math.ceil(+d[1] / 60)}분 뒤 재설정)` : ''));
        e.quota = true; throw e;
      }
    }
    if ((resp.status === 429 || resp.status >= 500) && attempt < 6) {
      // 429 응답의 RetryInfo.retryDelay("37s")를 따르고, 없으면 지수 백오프
      const m = text.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
      const wait = m ? Math.ceil(+m[1] + 1) * 1000 : 10000 * 2 ** (attempt - 1);
      console.warn(`HTTP ${resp.status}, ${Math.round(wait / 1000)}초 후 재시도 (${attempt}/5)`);
      await sleep(wait);
      continue;
    }
    throw new Error(`Gemini HTTP ${resp.status}: ${text}`);
  }
}

const round = v => Number(v.toFixed(DECIMALS));
let totalTokens = 0, stopped = null;
for (let i = 0; i < todo.length; i += BATCH) {
  const chunk = todo.slice(i, i + BATCH);
  const tokens = estimateTokens(chunk.map(d => d.text));
  const t0 = Date.now();
  let vectors;
  try { vectors = await embed(chunk); }
  catch (e) { if (!e.quota) throw e; stopped = e.message; break; }
  totalTokens += tokens;
  chunk.forEach((d, k) => {
    if (!vectors[k] || vectors[k].length !== DIMENSIONS) throw new Error(`${d.id}: ${vectors[k] && vectors[k].length}차원`);
    d.embedding = vectors[k].map(round);
  });
  console.log(`${Math.min(i + BATCH, todo.length)}/${todo.length}`);
  if (i + BATCH < todo.length) await sleep(Math.max(0, tokens / TOKENS_PER_MINUTE * 60000 - (Date.now() - t0)));
}
save();
if (stopped) { console.error(`중단: ${stopped}. 나머지는 한도가 풀린 뒤 같은 명령으로 이어서 실행하면 됩니다.`); process.exit(2); }
console.log(`완료: 요청 ${todo.length}건, 추정 ${totalTokens} 토큰`);
