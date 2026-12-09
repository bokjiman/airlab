// 업무 캘린더 → Research Tracker(research.html) 한 방향 반영.
// 사용: node sync_tracker.js <cal.html> <ov.json|ov.jsonl> <research.html> <YYYY-MM-DD 오늘>
// 업무 캘린더 항목에 rt 필드가 있을 때만 움직인다. rt 는 객체 하나 또는 배열.
//   rt: { id:"rv-07", ev:"resubmit", venue:"Research in Developmental Disabilities",
//         date:"2026-12-07"(없으면 그 일정의 마지막 날), note:"", stage:"review", round:"Under Review",
//         ok:1(투고·재투고를 실제로 마쳤다는 표시),
//         새 논문이면 title, authors, index, lang, kind("paper"|"project") 도 함께 }
// 규칙: 날짜가 오늘 이후인 사건은 넣지 않는다. 투고(submit)·재투고(resubmit)·신청(apply)은
// ok:1 이거나 제목에 "(완료" 가 있어야 넣는다(마감일이 지났다고 낸 것으로 보지 않음).
// 같은 종류·학술지·날짜(또는 같은 달로 적힌) 사건이 이미 있으면 다시 넣지 않는다.
// stage·round 는 사건을 새로 넣은 경우에만 바꾼다. 트래커에서 지우거나 고친 내용은 되돌리지 않는다.
const fs = require('fs');
const vm = require('vm');
const [calPath, ovPath, rtPath, today] = process.argv.slice(2);
if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) { console.error('usage: node sync_tracker.js cal.html ov.jsonl research.html YYYY-MM-DD'); process.exit(2); }

const html = fs.readFileSync(calPath, 'utf8');
function grab(name) {
  const s = html.indexOf('const ' + name + ' = [');
  if (s < 0) throw new Error('not found ' + name);
  let i = html.indexOf('[', s), depth = 0, inStr = null;
  for (let k = i; k < html.length; k++) {
    const c = html[k];
    if (inStr) { if (c === '\\') { k++; continue; } if (c === inStr) inStr = null; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '[') depth++;
    if (c === ']') { depth--; if (depth === 0) return vm.runInNewContext('(' + html.slice(i, k + 1) + ')'); }
  }
  throw new Error('unterminated ' + name);
}
function loadOv(path) {
  const raw = fs.readFileSync(path, 'utf8').trim();
  if (!path.endsWith('.jsonl')) return JSON.parse(raw);
  const o = { add: [], edit: {}, del: [] };
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.trim()[0] !== '{') continue;
    const doc = JSON.parse(line), d = doc.data || {};
    if (d.kind === 'add' && d.item) o.add.push(Object.assign({ id: doc.id }, d.item));
    else if (d.kind === 'edit' && d.fields) o.edit[doc.id] = Object.assign(o.edit[doc.id] || {}, d.fields);
    else if (d.kind === 'del') o.del.push(doc.id);
  }
  return o;
}
const ov = loadOv(ovPath);
const del = new Set(ov.del || []), edit = ov.edit || {};
const items = grab('ITEMS').concat(grab('NOW_ITEMS'), ov.add || [])
  .filter(it => !del.has(it.id))
  .map(it => Object.assign({}, it, edit[it.id] || {}))
  .filter(it => it.rt);

const page = fs.readFileSync(rtPath, 'utf8');
const A = '/*DATA-START*/', B = '/*DATA-END*/';
const a = page.indexOf(A), b = page.indexOf(B);
if (a < 0 || b < 0) throw new Error('DATA markers not found in research.html');
const DATA = JSON.parse(page.slice(a + A.length, b));
const byId = new Map(DATA.map(x => [x.id, x]));

const NEEDS_OK = new Set(['submit', 'resubmit', 'apply']);
const OK_EV = new Set(['start', 'submit', 'decision', 'revise', 'resubmit', 'reject', 'accept', 'publish', 'present', 'shelve', 'apply', 'award', 'decline', 'report', 'end', 'note']);
const log = [];
for (const it of items) {
  for (const r of [].concat(it.rt)) {
    if (!r || !r.id || !OK_EV.has(r.ev)) { log.push('건너뜀(형식): ' + it.id); continue; }
    const last = String(it.i[it.i.length - 1] || '').split('/').pop();
    const date = r.date || last;
    if (!date || date > today) continue;
    if (NEEDS_OK.has(r.ev) && !r.ok && !/\(완료/.test(it.t || '')) continue;
    let p = byId.get(r.id);
    if (!p) {
      if (!r.title) { log.push('트래커에 없는 id, 제목 없음: ' + r.id + ' (' + it.id + ')'); continue; }
      p = { id: r.id, kind: r.kind || 'paper', stage: r.stage || 'review', title: r.title };
      for (const k of ['venue', 'index', 'lang', 'round', 'authors']) if (r[k]) p[k] = r[k];
      p.events = [];
      DATA.push(p); byId.set(p.id, p);
      log.push('새 항목: ' + p.id + ' ' + p.title);
    }
    p.events = p.events || [];
    const venue = r.venue || '';
    const dup = p.events.some(e => e.type === r.ev && (e.venue || '') === venue &&
      (e.date === date || (e.date && date.startsWith(e.date)) || (!e.date && venue)));
    if (dup) continue;
    const ev = { date, type: r.ev };
    if (venue) ev.venue = venue;
    if (r.note) ev.note = r.note;
    p.events.push(ev);
    if (r.stage) p.stage = r.stage;
    if (r.round) p.round = r.round;
    if (venue && ['submit', 'resubmit'].includes(r.ev)) p.venue = venue;
    log.push('사건 추가: ' + p.id + ' ' + r.ev + ' ' + date + (venue ? ' ' + venue : ''));
  }
}
if (log.some(l => l.startsWith('사건') || l.startsWith('새'))) {
  const out = page.slice(0, a + A.length) + JSON.stringify(DATA) + page.slice(b);
  fs.writeFileSync(rtPath, out);
}
console.log(log.length ? log.join('\n') : '변경 없음');
