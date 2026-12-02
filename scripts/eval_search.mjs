// 검색 품질 평가: scripts/eval_queries.json의 질문마다 기대한 학자·사조·항로가 몇 위에 나오는지 잰다.
// 키워드 검색(dsSearch)과 화면 코드는 index.html의 것을 그대로 쓰려고 Playwright로 페이지를 띄운다.
// 실행: GEMINI_API_KEY=... node scripts/eval_search.mjs [embeddings 파일.json] [--fails [방식 이름]]   (검색어 임베딩은 .eval_query_cache.json에 저장)
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(ROOT + '/')('playwright');
const fileArg = process.argv.slice(2).find(a => a.endsWith('.json'));
const EMB = path.resolve(fileArg || path.join(ROOT, 'embeddings.json'));
const queries = JSON.parse(readFileSync(path.join(ROOT, 'scripts/eval_queries.json'), 'utf8'));
const cacheFile = path.join(ROOT, 'scripts/.eval_query_cache.json');
const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
const MODEL = 'gemini-embedding-001', DIM = 1536;
for (const { q } of queries) {
  if (cache[q]) continue;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ content: { parts: [{ text: q }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: DIM }) });
  if (!r.ok) throw new Error('Gemini ' + r.status + ' ' + (await r.text()).slice(0, 200));
  cache[q] = (await r.json()).embedding.values.map(v => +v.toFixed(6));
  writeFileSync(cacheFile, JSON.stringify(cache));
}
const srv = http.createServer((req, res) => {
  if (req.url.startsWith('/embeddings.json')) { res.setHeader('Content-Type', 'application/json'); return res.end(readFileSync(EMB)); }
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(readFileSync(path.join(ROOT, 'index.html')));
}).listen(0);
const br = await chromium.launch();
const pg = await br.newPage();
await pg.addInitScript(() => localStorage.setItem('philoverse_entry_seen', '1'));
await pg.goto(`http://localhost:${srv.address().port}/`); await pg.waitForTimeout(800);
const out = await pg.evaluate(async ({ queries, cache }) => {
  const idx = await loadSemanticIndex();
  const key = d => d.type + ':' + d.id;
  const resolve = e => { const [k, name] = [e[0], e.slice(2)];
    if (k === 'p') { const m = Object.values(PH).filter(p => p.name.includes(name)); if (m.length !== 1) throw new Error('학자 이름 확인: ' + name + ' → ' + m.map(p => p.name)); return 'philosopher:' + m[0].id; }
    if (k === 't') { const m = TOPIC_ROUTES.filter(t => t.shortTitle === name); if (m.length !== 1) throw new Error('항로 확인: ' + name); return 'topic:' + m[0].id; }
    const m = Object.entries(TRAD_KO).filter(([, v]) => v === name); if (m.length !== 1) throw new Error('사조 확인: ' + name); return 'tradition:' + m[0][0]; };
  const title = {}; idx.docs.forEach(d => title[key(d)] = d.title);
  const rows = queries.map(({ group, q, expect }) => {
    const exp = expect.map(resolve);
    const sem = idx.docs.filter(d => d.type !== 'reading').map(d => [key(d), cosineSimilarity(cache[q], d.embedding)]).sort((a, b) => b[1] - a[1]);
    const kw = dsSearch(q, 9999).map(h => [h.doc.type + ':' + h.doc.id, h.score]);
    return { group, q, exp, sem, kw };
  });
  return { rows, title, n: idx.docs.filter(d => d.type !== 'reading').length };   // 도서는 결과 목록에 섞지 않으므로 순위에서 뺀다
}, { queries, cache });
await br.close(); srv.close();

// ── 순위 결합 방식 ──
const rankMap = list => new Map(list.map(([k], i) => [k, i + 1]));
const methods = {
  '의미(현재)': r => r.sem.map(x => x[0]),
  '키워드': r => r.kw.map(x => x[0]),
  // RRF: 두 순위의 역수를 더한다. 키워드에 걸리지 않은 문서는 의미 순위만 반영
  'RRF k=20': r => rrf(r, 20, 1), 'RRF k=60': r => rrf(r, 60, 1), 'RRF k=20, 키워드 0.5': r => rrf(r, 20, 0.5),
  // 가산: 의미 점수(질문 안에서 0~1로 편 값)에 키워드 점수(최고점 대비 비율)를 더한다
  '가산 0.3': r => add(r, 0.3), '가산 0.5': r => add(r, 0.5), '가산 1.0': r => add(r, 1.0),
};
function rrf(r, k, wk) { const s = rankMap(r.sem), w = rankMap(r.kw);
  return r.sem.map(([key]) => [key, 1 / (k + s.get(key)) + (w.has(key) ? wk / (k + w.get(key)) : 0)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
function add(r, wk) { const hi = r.sem[0][1], lo = r.sem[r.sem.length - 1][1]; const kmax = r.kw.length ? r.kw[0][1] : 1; const km = new Map(r.kw);
  return r.sem.map(([key, v]) => [key, (v - lo) / (hi - lo) + wk * (km.get(key) || 0) / kmax]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
const groups = ['전체', ...new Set(out.rows.map(r => r.group))];
const pct = (a, n) => (100 * a / n).toFixed(0).padStart(3) + '%';
const report = {};
for (const [name, fn] of Object.entries(methods)) {
  report[name] = {};
  for (const g of groups) {
    const rows = out.rows.filter(r => g === '전체' || r.group === g); let p1 = 0, p3 = 0, a5 = 0, rec = 0, mrr = 0;
    rows.forEach(r => { const order = fn(r); const pos = k => { const i = order.indexOf(k); return i < 0 ? Infinity : i + 1; };
      const first = pos(r.exp[0]), best = Math.min(...r.exp.map(pos));
      p1 += first <= 1; p3 += first <= 3; a5 += best <= 5; rec += r.exp.filter(k => pos(k) <= 10).length / r.exp.length; mrr += 1 / best; });
    report[name][g] = { n: rows.length, p1, p3, a5, rec: rec / rows.length, mrr: mrr / rows.length };
  }
}
console.log(`문서 ${out.n}개, 질문 ${out.rows.length}개 (${EMB.split('/').pop()})`);
console.log('방식'.padEnd(22), groups.map(g => (g + ' 1위/3위내/상위5/재현10').padEnd(30)).join(''));
for (const [name, r] of Object.entries(report)) console.log(name.padEnd(22), groups.map(g => { const x = r[g]; return `${pct(x.p1, x.n)} ${pct(x.p3, x.n)} ${pct(x.a5, x.n)} ${(100 * x.rec).toFixed(0).padStart(3)}%`.padEnd(30); }).join(''));
// 의미 검색의 점수 분포와 실패 사례
const gap = out.rows.map(r => r.sem[0][1] - r.sem[9][1]); const top = out.rows.map(r => r.sem[0][1]);
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`\n의미 점수: 1위 평균 ${avg(top).toFixed(3)}, 1위-10위 차 평균 ${avg(gap).toFixed(3)}, 전체 문서 최저 평균 ${avg(out.rows.map(r => r.sem[r.sem.length - 1][1])).toFixed(3)}`);
if (process.argv.includes('--fails')) {
  const m = process.argv[process.argv.indexOf('--fails') + 1] || '의미(현재)';
  out.rows.forEach(r => { const order = methods[m](r); const first = order.indexOf(r.exp[0]) + 1;
    if (first > 3 || first === 0) console.log(`  [${r.group}] ${r.q}\n     기대 ${out.title[r.exp[0]]} → ${first || '없음'}위 | 실제 상위: ${order.slice(0, 4).map(k => out.title[k]).join(', ')}`); });
}
