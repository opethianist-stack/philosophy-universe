// index.html의 DEEP_DIVES(곱씹어 보기 글)에서 대화 함수가 쓸 자료를 뽑아 api/_deep_dives.js로 저장한다.
// 철학자와 직접 이야기하기에 쓸 학자별 자료(소개, 물음, 비유, 관계, 첫마디)도 여기서 뽑아 api/_personas.js로 저장한다.
// 글의 본문은 서버에만 두고, 클라이언트는 학자 id만 보낸다(임의의 글을 넣어 일반 챗봇처럼 쓰는 것을 막기 위해).
// 곱씹어 보기 글이나 학자 소개, scripts/persona_data.mjs를 고치면 다시 실행: node scripts/build_chat_context.js
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { OPENERS, TOPIC_OPENERS, NOTES } from './persona_data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function grab(name) {
  const start = html.indexOf('const ' + name);
  if (start < 0) throw new Error(name + ' not found in index.html');
  let i = html.indexOf('=', start) + 1;
  while (/\s/.test(html[i])) i++;
  const open = html[i], close = open === '{' ? '}' : ']';
  let depth = 0, quote = null, esc = false, j = i;
  for (; j < html.length; j++) {
    const c = html[j];
    if (quote) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) break;
  }
  return new Function('return (' + html.slice(i, j + 1) + ');')();
}

const DEEP = grab('DEEP_DIVES'), RAW = grab('RAW'), EXTRA = grab('EXTRA');
const name = id => (RAW.n.find(n => n[0] === id) || [])[1];
const plain = h => h.replace(/<\/(p|div|h4)>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();

// 글의 주인. 한 학자에 글이 여럿이면 글 id와 학자 id가 다르고(who), 여러 학자가 함께 쓰는 글은 who가 배열이다
const owners = (id, d) => [].concat(d.who || id);

const out = {};
for (const [id, d] of Object.entries(DEEP)) {
  if (!d.opener) throw new Error(id + ': opener(첫 질문)가 없습니다');
  const ns = owners(id, d).map(w => RAW.n.find(x => x[0] === w));
  if (ns.some(n => !n)) throw new Error(id + ': 학자를 찾을 수 없습니다(who 확인)');
  const related = d.related.map(rid => {
    const r = RAW.n.find(x => x[0] === rid); if (!r) return null;
    return `- ${r[1]} (${r[2]}): ${(EXTRA[rid] && EXTRA[rid].hook) || r[7]}`;
  }).filter(Boolean).join('\n');
  out[id] = {
    title: d.title,
    philosopher: ns.map(n => n[1]).join(', '),
    opener: d.opener,
    text: [`# ${d.title} (${ns.map(n => `${n[1]}, ${n[2]}`).join(' / ')})`, plain(d.lead), ...d.sections.map(s => (s.h ? `## ${s.h}\n` : '') + plain(s.html)), `## 함께 볼 학자\n${related}`].join('\n\n'),
  };
}
writeFileSync(path.join(ROOT, 'api/_deep_dives.js'),
  '// scripts/build_chat_context.js가 index.html에서 생성한 파일. 직접 고치지 말 것.\nexport default ' + JSON.stringify(out, null, 1) + ';\n');
for (const [id, d] of Object.entries(out)) console.log(id, d.title, d.text.length + '자');

// ── 철학자 대화 자료 ── 글이 있는 학자와, 글이 없어도 OPENERS에 첫마디가 있는 학자를 연다. 글 본문은 _deep_dives.js에 이미 있으므로 글 id만 적어 둔다
const byId = Object.fromEntries(RAW.n.map(n => [n[0], n]));
const who = id => `${byId[id][1]}(${byId[id][2]})`;
const people = {};
for (const [k, d] of Object.entries(DEEP)) for (const w of owners(k, d)) (people[w] ??= []).push(k);
for (const id of Object.keys(OPENERS)) { if (!byId[id]) throw new Error(id + ': persona_data.mjs에 있지만 지도에 없는 학자입니다'); people[id] ??= []; }
// 카드의 "조금 더 깊이" 설명이 있으면 대화 자료에도 넣는다
const DEEPER = JSON.parse(readFileSync(path.join(ROOT, 'notes.json'), 'utf8'));
const personas = {};
for (const [id, dives] of Object.entries(people)) {
  // RAW.n 한 줄: id, 이름, 생몰, x, y, 크기, 색, 소개, 물음, 핵심어, 저서
  const n = byId[id], x = EXTRA[id] || {};
  if (!OPENERS[id]) throw new Error(id + ': scripts/persona_data.mjs에 첫마디가 없습니다');
  for (const k of dives.slice(1)) if (!TOPIC_OPENERS[k]) throw new Error(k + ': scripts/persona_data.mjs의 TOPIC_OPENERS에 첫마디가 없습니다');
  const rel = RAW.l.filter(l => l[0] === id || l[1] === id).map(l => `- ${who(l[0])} → ${who(l[1])} [${l[2]}] ${l[5]}`).join('\n');
  personas[id] = {
    name: n[1], years: n[2], living: /[–-]\s*$/.test(n[2]), opener: OPENERS[id], dives,
    ...(dives.length > 1 && { topicOpeners: Object.fromEntries(dives.slice(1).map(k => [k, TOPIC_OPENERS[k]])) }),
    text: [`# ${n[1]} (${n[2]})`, `소개: ${n[7]}`, `물음: ${n[8]}`, `핵심어: ${(n[9] || '').split('|').join(', ')}`, `저서: ${(n[10] || '').split('|').join(', ')}`,
      x.hook && `한 줄: ${x.hook}`, x.metaphor && `비유: ${x.metaphor}`, NOTES[id] && `덧붙인 자료: ${NOTES[id]}`,
      DEEPER[id] && `\n## 조금 더 깊이\n${DEEPER[id].parts.map(x => `${x.h}: ${x.t}`).join('\n')}`,
      `\n## 다른 학자와의 관계 (화살표는 앞사람에게서 뒷사람 쪽으로 향한다)\n${rel}`].filter(Boolean).join('\n'),
  };
}
for (const id of Object.keys(NOTES)) if (!personas[id]) throw new Error(id + ': persona_data.mjs에 자료가 있지만 첫마디(OPENERS)가 없습니다');
for (const k of Object.keys(TOPIC_OPENERS)) if (!Object.values(people).some(d => d.indexOf(k) > 0)) throw new Error(k + ': TOPIC_OPENERS에 있지만 어느 학자의 둘째 글 이후가 아닙니다');
writeFileSync(path.join(ROOT, 'api/_personas.js'),
  '// scripts/build_chat_context.js가 index.html과 scripts/persona_data.mjs에서 생성한 파일. 직접 고치지 말 것.\nexport default ' + JSON.stringify(personas, null, 1) + ';\n');
console.log('철학자 대화', Object.keys(personas).length + '명, 살아 있는 학자', Object.values(personas).filter(p => p.living).length + '명');
// 화면이 읽는 것은 첫마디뿐이다. 여기 있는 학자에게만 대화 버튼이 나온다. 둘째 글부터는 글 id로 적는다
writeFileSync(path.join(ROOT, 'personas.json'), JSON.stringify(Object.fromEntries(Object.entries(personas).flatMap(([id, p]) => [[id, p.opener], ...Object.entries(p.topicOpeners || {})])), null, 1) + '\n');
