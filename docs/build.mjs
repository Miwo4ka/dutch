// Собирает app/data.json для приложения из файлов курса:
//   план.md, прогресс.md, уроки/неделя-NN.md и (если есть) уроки/неделя-NN.json с упражнениями.
// Запуск: node app/build.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = dirname(fileURLToPath(import.meta.url));
const root = join(app, '..');
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');
const plain = s => (s ?? '').replace(/\*\*|\*|`/g, '').trim();

// Текст раздела "## ...", в заголовке которого есть name
const section = (md, name) => md.split(/^## /m).find(p => p.split('\n')[0].includes(name)) ?? '';

// Строки всех таблиц в тексте, без шапки и разделителя
function rows(text) {
  const out = [];
  let inTable = false;
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|')) { inTable = false; continue; }
    const cells = t.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    if (!inTable) { inTable = true; continue; }
    if (cells.every(c => /^:?-+:?$/.test(c))) continue;
    out.push(cells);
  }
  return out;
}

const plan = read('план.md');
const progress = read('прогресс.md');

const week = rows(section(plan, 'Как устроена неделя'))
  .map(([day, what, time]) => ({ day: plain(day), what: plain(what), time: plain(time) }));
const map = rows(section(plan, 'Карта 12 недель'))
  .map(([n, topic, goal]) => ({ n: Number(plain(n)), topic: plain(topic), goal: plain(goal) }));

const lessons = readdirSync(join(root, 'уроки'))
  .map(f => f.match(/^неделя-(\d+)\.md$/))
  .filter(Boolean)
  .map(m => {
    const n = Number(m[1]);
    const md = read(`уроки/${m[0]}`);
    const title = (md.match(/^# (.*)$/m)?.[1] ?? `Урок ${n}`).replace(/^Урок \d+\.\s*/, '');
    const cards = rows(section(md, 'Фразы'))
      .filter(r => r[0].startsWith('*'))
      .map(([nl, ru, hint]) => ({ nl: plain(nl), ru: plain(ru), hint: plain(hint) }));
    const jf = join(root, 'уроки', `неделя-${m[1]}.json`);
    const extra = existsSync(jf) ? JSON.parse(readFileSync(jf, 'utf8')) : {};
    return { n, title, md, cards, exercises: extra.exercises ?? [] };
  })
  .sort((a, b) => a.n - b.n);

if (!week.length || !map.length || !lessons.length) {
  console.error('Не нашёл распорядок, карту или уроки — проверьте заголовки в план.md и файлы в уроки/.');
  process.exit(1);
}

writeFileSync(join(app, 'data.json'), JSON.stringify({ plan, progress, week, map, lessons }, null, 1));
console.log(`data.json: ${week.length} дней, ${map.length} недель в карте, уроков: ${lessons.length}`);
for (const l of lessons) console.log(`  урок ${l.n} «${l.title}»: карточек ${l.cards.length}, упражнений ${l.exercises.length}`);
