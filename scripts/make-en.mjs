/**
 * Английская копия страницы для поиска и для зарубежных пересылок.
 *
 * Переключатель языка на сайте работает на JavaScript, поэтому у поисковика
 * есть только русский текст. Скрипт берёт index.html, подставляет английские
 * строки из словаря app.js и пишет en/index.html. Адреса ассетов не трогаем:
 * их разрешает <base href="../">.
 *
 * Запуск:  node scripts/make-en.mjs   (после правок index.html или словаря)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'index.html');
const APP = join(ROOT, 'app.js');
const OUT_DIR = join(ROOT, 'en');

const PY = 'https://titlehhhh.github.io/puzyr-ai';

const html = await readFile(SOURCE, 'utf8');
const app = await readFile(APP, 'utf8');

const literal = app.match(/var I18N = (\{[\s\S]*?\n  \});/);
if (!literal) throw new Error('Не нашёл словарь I18N в app.js');
const I18N = new Function(`return ${literal[1]}`)();
const en = I18N.en;

const JSONLD_EN = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "${PY}/en/#website",
      "url": "${PY}/en/",
      "name": "PUZYR AI",
      "alternateName": ["ПУЗЫРЬ AI", "AI Bubble Countdown", "when will the AI bubble burst"],
      "description": "A countdown to the AI bubble bursting, with real quotes from AI companies and a live bubble index.",
      "inLanguage": ["en", "ru"]
    },
    {
      "@type": "WebApplication",
      "name": "PUZYR AI — when will the AI bubble burst",
      "url": "${PY}/en/",
      "applicationCategory": "FinanceApplication",
      "operatingSystem": "Any",
      "isAccessibleForFree": true,
      "inLanguage": ["en", "ru"],
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "featureList": [
        "Countdown to 31 March 2028",
        "Pressure inside the bubble",
        "AI company quotes",
        "Composite bubble index"
      ]
    }
  ]
}
</script>`;

/** Точечные замены вне словаря: заголовки, превью, aria-подписи, служебные атрибуты. */
const REPLACEMENTS = [
  ['<html lang="ru" data-lang="ru">', '<html lang="en" data-lang="en">'],
  ['<title>Когда лопнет ИИ-пузырь — ПУЗЫРЬ AI, обратный отсчёт</title>',
    '<title>When will the AI bubble burst? — PUZYR AI countdown</title>'],
  ['content="Обратный отсчёт до лопания ИИ-пузыря: 31 марта 2028. Давление в пузыре, настоящие котировки AI-компаний и живой индекс пузыря. Без регистрации."',
    'content="Countdown to the AI bubble bursting: 31 March 2028. Pressure inside the bubble, real AI stock quotes and a live bubble index. No sign-up."'],
  [`<link rel="canonical" href="${PY}/">`, `<link rel="canonical" href="${PY}/en/">`],
  ['content="ИИ-пузырь лопнет через год. Смотрите на манометр"',
    'content="The AI bubble bursts in a year. Watch the gauge"'],
  ['content="Станция наблюдения: давление в пузыре, отсчёт до разрыва и настоящий индекс пузыря по биржевым данным."',
    'content="Observation station: pressure inside the bubble, a countdown to the rupture and a real index built from market data."'],
  [`<meta property="og:url" content="${PY}/">`, `<meta property="og:url" content="${PY}/en/">`],
  ['<meta property="og:locale" content="ru_RU">', '<meta property="og:locale" content="en_US">'],
  ['<meta property="og:locale:alternate" content="en_US">', '<meta property="og:locale:alternate" content="ru_RU">'],
  ['content="ПУЗЫРЬ AI: обратный отсчёт до лопания ИИ-пузыря, манометр давления и индекс"',
    'content="PUZYR AI: countdown to the AI bubble bursting, pressure gauge and live index"'],
  ['content="Обратный отсчёт до лопания ИИ-пузыря, давление в пузыре и настоящий индекс по котировкам AI-компаний."',
    'content="A countdown to the AI bubble bursting, pressure inside the bubble and a real index built from AI stock quotes."'],
  ['aria-label="Шкала давления в пузыре"', 'aria-label="Bubble pressure scale"'],
  ['aria-label="Выбор графика"', 'aria-label="Chart selection"'],
  ['role="tabpanel" aria-label="График"', 'role="tabpanel" aria-label="Chart"'],
  ['aria-label="График индекса пузыря"', 'aria-label="Bubble index chart"'],
  ['<div class="share" role="group" aria-label="Поделиться">', '<div class="share" role="group" aria-label="Share">'],
  ['<button class="tool primary" id="shareMain" type="button">Поделиться</button>',
    '<button class="tool primary" id="shareMain" type="button">Share</button>'],
  ['<h1 class="human" id="humanMain">1 год 5 месяцев 12 дней</h1>',
    '<h1 class="human" id="humanMain">1 year 5 months 12 days</h1>'],
  [`<p class="count-note" id="countNote">Пузырь отклонился от равновесия. Отсчёт идёт с той минуты, когда рынок перестал объяснять рост выручки.</p>`,
    `<p class="count-note" id="countNote">${en.stateLines.calm}</p>`],
  [`<p class="state-line" id="stateLine">Пузырь держит форму. Давление в норме, наблюдатель на месте.</p>`,
    `<p class="state-line" id="stateLine">${en.stateLines.calm}</p>`],
  ['<button class="tool" id="soundBtn" type="button" aria-pressed="true">Звук</button>',
    '<button class="tool" id="soundBtn" type="button" aria-pressed="true">Sound</button>'],
  ['<p class="gauge-state" id="stateChip" data-state="calm">Устойчив</p>',
    `<p class="gauge-state" id="stateChip" data-state="calm">${en.states.calm}</p>`],
  ['<span class="mono" id="targetDate">31 марта 2028, 23:59</span>',
    '<span class="mono" id="targetDate">31 March 2028, 23:59</span>'],
  ['<span class="readout-name" id="chartName">Индекс пузыря</span>',
    '<span class="readout-name" id="chartName">Bubble index</span>'],
  ['<p class="stamp" id="dataStamp">данные не загружены</p>',
    '<p class="stamp" id="dataStamp">no data loaded</p>'],
  ['<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../">']
];

let out = html;

// Разметка Schema.org — отдельным блоком, чтобы не собирать его регулярками.
const ld = out.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/);
if (!ld) throw new Error('Не нашёл JSON-LD в index.html');
out = out.replace(ld[0], JSONLD_EN);

for (const [from, to] of REPLACEMENTS) {
  if (!out.includes(from)) throw new Error(`Не нашёл в index.html: ${from.slice(0, 70)}`);
  // Заголовок встречается дважды: в og:title и в twitter:title.
  out = out.split(from).join(to);
}

// Тексты элементов с data-i18n берём из словаря app.js.
let replaced = 0;
out = out.replace(
  /(<([a-zA-Z0-9]+)([^>]*\sdata-i18n="([^"]+)"[^>]*)>)([^<]*)(<\/\2>)/g,
  (match, open, tag, attrs, key, text, close) => {
    if (en[key] === undefined) throw new Error(`Нет английского текста для ключа ${key}`);
    replaced += 1;
    return open + en[key] + close;
  }
);

await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, 'index.html'), out, 'utf8');

const leftovers = out.match(/[А-Яа-яЁё]{4,}/g) || [];
console.log(`en/index.html: ${replaced} подписей из словаря, ${leftovers.length} русских фрагментов осталось`);
if (leftovers.length) console.log('  остались: ' + [...new Set(leftovers)].join(', '));
