// index.html의 DEEP_DIVES(곱씹어 보기 글)에서 대화 함수가 쓸 자료를 뽑아 api/_deep_dives.js로 저장한다.
// 글의 본문은 서버에만 두고, 클라이언트는 학자 id만 보낸다(임의의 글을 넣어 일반 챗봇처럼 쓰는 것을 막기 위해).
// 곱씹어 보기 글을 추가·수정하면 다시 실행: node scripts/build_chat_context.js
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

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

const out = {};
for (const [id, d] of Object.entries(DEEP)) {
  if (!d.opener) throw new Error(id + ': opener(첫 질문)가 없습니다');
  const n = RAW.n.find(x => x[0] === (d.who || id));   // 한 학자에 글이 여럿이면 글 id와 학자 id가 다르다
  if (!n) throw new Error(id + ': 학자를 찾을 수 없습니다(who 확인)');
  const related = d.related.map(rid => {
    const r = RAW.n.find(x => x[0] === rid); if (!r) return null;
    return `- ${r[1]} (${r[2]}): ${(EXTRA[rid] && EXTRA[rid].hook) || r[7]}`;
  }).filter(Boolean).join('\n');
  out[id] = {
    title: d.title,
    philosopher: n[1],
    opener: d.opener,
    text: [`# ${d.title} (${n[1]}, ${n[2]})`, d.lead, ...d.sections.map(s => `## ${s.h}\n${plain(s.html)}`), `## 함께 볼 학자\n${related}`].join('\n\n'),
  };
}
writeFileSync(path.join(ROOT, 'api/_deep_dives.js'),
  '// scripts/build_chat_context.js가 index.html에서 생성한 파일. 직접 고치지 말 것.\nexport default ' + JSON.stringify(out, null, 1) + ';\n');
for (const [id, d] of Object.entries(out)) console.log(id, d.title, d.text.length + '자');
