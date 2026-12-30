// 익명 플레이 통계를 날짜별 파일로 저장한다. 공개된 읽기 주소만 쓰고, 닉네임은 요청하지 않는다
import {mkdirSync, writeFileSync} from 'node:fs';
const B = 'https://firestore.googleapis.com/v1/projects/abyss-staircase/databases/(default)/documents/';
async function list(path, order, fields, stop) {
  const out = [];
  let token = '';
  for (let i = 0; i < 200; i++) {
    const q = new URLSearchParams({pageSize: '50', orderBy: order});
    for (const f of fields) q.append('mask.fieldPaths', f);
    if (token) q.set('pageToken', token);
    const r = await fetch(B + path + '?' + q);
    if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + (await r.text()).slice(0, 300));
    const j = await r.json(), d = j.documents || [];
    out.push(...d);
    token = j.nextPageToken;
    if (!token || (stop && d.some(stop))) break;
  }
  return out;
}
const dayName = d => new Date(d * 864e5).toISOString().slice(0, 10);
const today = Math.floor((Date.now() + 324e5) / 864e5); // 한국 날짜
const out = process.argv[2];
mkdirSync(out, {recursive: true});

// 최근 3일치를 다시 받아 날짜별로 덮어쓴다
const since = today - 2, day = x => Number(x.fields.d.integerValue);
const docs = (await list('stat', 'at desc', ['d', 's', 'at'], x => day(x) < since)).filter(x => day(x) >= since);
for (let d = since; d <= today; d++) {
  const L = docs.filter(x => day(x) === d).map(x => x.name.split('/').pop().slice(0, 6) + ' ' + x.fields.s.stringValue).sort();
  if (L.length) writeFileSync(`${out}/${dayName(d)}.txt`, L.join('\n') + '\n');
}
// 랭킹은 직업과 수치만
const rank = [];
for (const x of await list('tower2', 'f desc', ['j', 'f', 'at'])) rank.push(`tower ${x.fields.j.stringValue} ${x.fields.f.integerValue} ${x.fields.at.timestampValue.slice(0, 10)}`);
for (const c of ['war', 'rog', 'mag', 'spi', 'fig'])
  for (const x of await list(`power2/${c}/list`, 'p desc', ['j', 'p', 'at'])) rank.push(`power ${x.fields.j.stringValue || c} ${x.fields.p.integerValue} ${x.fields.at.timestampValue.slice(0, 10)}`);
writeFileSync(`${out}/rank.txt`, `updated ${new Date().toISOString()}\n` + rank.join('\n') + '\n');
console.log('stat', docs.length, 'rank', rank.length);
