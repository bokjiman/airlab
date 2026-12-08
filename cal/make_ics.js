const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(process.argv[2], 'utf8');
// argv[3]: ov.json ({add,edit,del}) or ov.jsonl (one db_list document per line: {id,data:{kind,item|fields}})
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
const ov = loadOv(process.argv[3]);
const out = process.argv[4];
const FROM = process.argv[5] || '2026-12-01', TO = process.argv[6] || '2027-12-31';
const PUB = process.argv[7] === 'public';

function grab(name) {
  const s = html.indexOf('const ' + name + ' = [');
  let i = html.indexOf('[', s), depth = 0, inStr = null;
  for (let k = i; k < html.length; k++) {
    const c = html[k];
    if (inStr) { if (c === '\\') { k++; continue; } if (c === inStr) inStr = null; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '[') depth++;
    if (c === ']') { depth--; if (depth === 0) return vm.runInNewContext('(' + html.slice(i, k + 1) + ')'); }
  }
  throw new Error('not found ' + name);
}
const ITEMS = grab('ITEMS'), NOW = grab('NOW_ITEMS');

const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const S = d => d.toISOString().slice(0, 10);
const addD = (d, n) => new Date(d.getTime() + n * 864e5);
const addY = (d, n) => new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()));
const pI = s => { const [a, b] = s.split('/'); return { st: D(a), en: D(b || a) }; };
const lo = D(FROM), hi = D(TO);

const del = new Set(ov.del || []);
const edit = ov.edit || {};
const events = [];
function push(it, st, en, est) {
  if (en < lo || st > hi) return;
  events.push({ it, st, en, est });
}
for (const it0 of ITEMS) {
  if (del.has(it0.id)) continue;
  const it = Object.assign({}, it0, edit[it0.id] || {});
  if (!it.me) continue;
  const conf = it.i.map(pI);
  conf.forEach(c => push(it, c.st, c.en, false));
  if (!it.np && conf.length) {
    const last = conf.reduce((a, b) => (b.st > a.st ? b : a));
    for (let k = 1; k <= 3; k++) {
      const st = addY(last.st, k), en = addY(last.en, k);
      if (st > hi) break;
      const near = conf.some(x => Math.abs(x.st - st) < 200 * 864e5);
      if (!near) push(it, st, en, true);
    }
  }
}
// de-dup projected copies of the same id+start
const seen = new Set();
const NOWALL = NOW.concat((ov.add || []).map(a => Object.assign({ cat: '' }, a)));
for (const it0 of NOWALL) {
  if (del.has(it0.id)) continue;
  const it = Object.assign({}, it0, edit[it0.id] || {});
  if (!it.me) continue;
  it.i.map(pI).forEach(c => push(it, c.st, c.en, false));
}

const clean = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');
const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const b = Buffer.from(line, 'utf8'); if (b.length <= 74) return line;
  const parts = []; let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch, 'utf8') > (parts.length ? 73 : 74)) { parts.push(cur); cur = ''; }
    cur += ch;
  }
  parts.push(cur); return parts.join('\r\n ');
}
function timeOf(it) {
  const d = clean(it.d).slice(0, 40);
  let m = d.match(/(\d{1,2}):(\d{2})(?:\s*[~∼-]\s*(\d{1,2}):(\d{2}))?/);
  if (m) return { h: +m[1], mi: +m[2], eh: m[3] ? +m[3] : null, emi: m[4] ? +m[4] : null };
  m = d.match(/(오전|오후|낮)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
  if (m) { let h = +m[2]; if ((m[1] === '오후') && h < 12) h += 12; return { h, mi: m[3] ? +m[3] : 0 }; }
  return null;
}
const pad = n => String(n).padStart(2, '0');
const ymd = d => S(d).replace(/-/g, '');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z');
const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kim Joonbeom//Work Calendar//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  'X-WR-CALNAME:김준범 업무 캘린더', 'X-WR-TIMEZONE:Asia/Seoul',
  'BEGIN:VTIMEZONE', 'TZID:Asia/Seoul', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0900', 'TZOFFSETTO:+0900', 'TZNAME:KST', 'END:STANDARD', 'END:VTIMEZONE'];
let n = 0;
events.sort((a, b) => a.st - b.st);
for (const e of events) {
  const key = e.it.id + S(e.st);
  if (seen.has(key)) continue; seen.add(key);
  const days = Math.round((e.en - e.st) / 864e5) + 1;
  let title = String(e.it.t || '').replace(/^\[오프라인\]\s*/, '');
  if (e.est) title = '[예상] ' + title;
  if (PUB) {
    if (!/학위논문/.test(title) && (e.it.cat === 'review' || /논문 심사|심사 요청|handling|BMC|OMNES/i.test(title))) title = (e.est ? '[예상] ' : '') + '논문 심사(저널 업무)';
    // titles are kept as entered (real names allowed by the owner, 2026-12-09)
  }
  let desc = PUB ? '' : clean(e.it.d);
  if (e.it.w && !PUB) desc = '시기: ' + e.it.w + '\n' + desc;
  if (e.est) desc = '작년 같은 시기를 옮긴 예상 일정입니다. 공문이 오면 바뀔 수 있습니다.\n' + desc;
  const ev = ['BEGIN:VEVENT', 'UID:' + key + '@kimjb-work-calendar', 'DTSTAMP:' + stamp];
  const tm = days === 1 && e.it.mt !== 0 ? timeOf(e.it) : null;
  if (tm && tm.h < 24) {
    const st = `${ymd(e.st)}T${pad(tm.h)}${pad(tm.mi)}00`;
    let eh = tm.eh != null ? tm.eh : tm.h + 1, emi = tm.eh != null ? tm.emi : tm.mi;
    if (eh > 23) { eh = 23; emi = 59; }
    ev.push('DTSTART;TZID=Asia/Seoul:' + st, 'DTEND;TZID=Asia/Seoul:' + `${ymd(e.st)}T${pad(eh)}${pad(emi)}00`);
  } else if (days <= 7) {
    ev.push('DTSTART;VALUE=DATE:' + ymd(e.st), 'DTEND;VALUE=DATE:' + ymd(addD(e.en, 1)));
  } else {
    title = '마감: ' + title;
    desc = '기간 ' + S(e.st) + ' ~ ' + S(e.en) + (desc ? '\n' + desc : '');
    ev.push('DTSTART;VALUE=DATE:' + ymd(e.en), 'DTEND;VALUE=DATE:' + ymd(addD(e.en, 1)));
  }
  ev.push('SUMMARY:' + esc(title));
  if (desc.trim()) ev.push('DESCRIPTION:' + esc(desc.trim()));
  ev.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  ev.forEach(x => L.push(fold(x)));
  n++;
}
L.push('END:VCALENDAR');
fs.writeFileSync(out, L.join('\r\n') + '\r\n');
console.log('events', n);
