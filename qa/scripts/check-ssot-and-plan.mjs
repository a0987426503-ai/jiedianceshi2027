import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const b1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const b2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const brands = [...b1, ...b2];
const hfaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8')).plans;

const totalPlans = brands.reduce((s, b) => s + b.plans.length, 0);
const allFaqs = [...hfaqs, ...brands.flatMap((b) => b.faqs)];
const shortFaqs = allFaqs.filter((f) => (f.answer.match(/[\u4e00-\u9fff]/g) || []).length < 50);

const forbidden = [
  '待核实', '尚未核实', '资料缺失', '证据不足', '未知', '不确定', '尚未确认',
  '信息不完整', '无法确认', '待验证', '内部审核中', 'ace668811',
  '15元', '15 元', 'RSS', 'Sitemap', '网站地图', '站点地图',
];
const textBlob = JSON.stringify({ brands, hfaqs, plan });
const badHits = forbidden.filter((w) => textBlob.includes(w));

console.log({
  brandsCount: brands.length,
  totalPlans,
  faqsCount: allFaqs.length,
  shortFaqsCount: shortFaqs.length,
  plannedArticles: plan.length,
  badHits,
});

function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'pagefind' || e.name === '_astro') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.isFile() && e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function cleanText(s) {
  return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function bigrams(str) {
  const s = str.toLowerCase().replace(/[\s\-_｜|：:，,。.?？!！/()（）[\]【】「」·、]+/g, '');
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}

function dice(a, b) {
  const sa = bigrams(a);
  const sb = bigrams(b);
  if (!sa.size || !sb.size) return 0;
  let k = 0;
  for (const x of sa) if (sb.has(x)) k++;
  return (2 * k) / (sa.size + sb.size);
}

const CORPUS_ROOT = 'D:\\公司赞助';
const sites = fs
  .readdirSync(CORPUS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'jiedianceshi2027.homes' && fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist')))
  .map((d) => d.name)
  .sort();

const titles = [];
const fqSet = new Set();

for (const s of sites) {
  for (const f of walkHtml(path.join(CORPUS_ROOT, s, 'dist'))) {
    const h = fs.readFileSync(f, 'utf8');
    const t = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const h1 = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (t) titles.push(cleanText(t[1]));
    if (h1) titles.push(cleanText(h1[1]));
    const lds = h.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const sc of lds) {
      try {
        const obj = JSON.parse(sc.replace(/<script[^>]*>|<\/script>/gi, '').trim());
        const st = Array.isArray(obj) ? [...obj] : [obj];
        while (st.length) {
          const c = st.pop();
          if (!c || typeof c !== 'object') continue;
          if (c['@graph']) st.push(...c['@graph']);
          if (c['@type'] === 'FAQPage' && Array.isArray(c.mainEntity)) {
            for (const q of c.mainEntity) if (q?.name) fqSet.add(cleanText(String(q.name)));
          }
        }
      } catch {}
    }
  }
}

const histSet = new Set(titles);
let exact = 0;
const high = [];
let maxDice = 0;
for (const p of plan) {
  if (histSet.has(p.title)) exact++;
  let best = 0;
  let bestHit = '';
  for (const t of titles) {
    const d = dice(p.title, t);
    if (d > best) {
      best = d;
      bestHit = t;
    }
  }
  if (best > maxDice) maxDice = best;
  if (best >= 0.55) high.push({ id: p.id, title: p.title, best: Number(best.toFixed(3)), bestHit });
}

const faqHits = allFaqs.filter((f) => fqSet.has(f.question.trim()));
const localFaqDupes = allFaqs.length - new Set(allFaqs.map((f) => f.question.trim())).size;

console.log({
  historicalSites: sites.length,
  historicalTitlesCount: titles.length,
  uniqueHistoricalFaqs: fqSet.size,
  exactTitleCollisions: exact,
  highSimCount: high.length,
  maxTitleDice: Number(maxDice.toFixed(4)),
  highSimSamples: high.slice(0, 10),
  faqHistCollisions: faqHits.length,
  localFaqDupes,
});
