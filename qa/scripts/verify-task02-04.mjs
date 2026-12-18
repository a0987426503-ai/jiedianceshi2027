import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const CORPUS_ROOT = 'D:\\公司赞助';

function hanCount(s) {
  return (String(s || '').match(/[\u4e00-\u9fff]/g) || []).length;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function bigrams(s) {
  const c = String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const set = new Set();
  for (let i = 0; i < c.length - 1; i++) set.add(c.slice(i, i + 2));
  return set;
}

function dice(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let ov = 0;
  for (const x of A) if (B.has(x)) ov++;
  return (2 * ov) / (A.size + B.size);
}

function get8Grams(text, withSub) {
  const clean = String(text || '').replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
  const grams = new Set();
  for (let i = 0; i <= clean.length - 8; i++) grams.add(clean.slice(i, i + 8));
  if (withSub) {
    const subs = new Set();
    for (const g of grams) subs.add(g);
    return subs;
  }
  return grams;
}

function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'pagefind' || e.name === '_astro') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.isFile() && e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function loadTsArticles(absPath) {
  const src = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', transpiled);
  fn(mod.exports, mod);
  for (const val of Object.values(mod.exports)) if (Array.isArray(val)) return val;
  return [];
}

const errors = [];

// 1. Verify all 200 published articles in source vs articles-plan.json
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8')).plans;
const planMap = new Map(plan.map((a) => [a.id, a]));
const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const b2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const baseFaqs = [...homeFaqs, ...b1.flatMap((b) => b.faqs), ...b2.flatMap((b) => b.faqs)];

const batchFolders = [
  ['task02-01', 20],
  ['task02-02', 20],
  ['task02-03', 100],
  ['task02-04', 60],
];

const allArticles = [];
const batchCounts = {};
for (const [folder, expectedCount] of batchFolders) {
  const dir = path.join(ROOT, 'src/data/articles', folder);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.ts')).sort() : [];
  let cnt = 0;
  for (const f of files) {
    const items = loadTsArticles(path.join(dir, f));
    cnt += items.length;
    allArticles.push(...items);
  }
  batchCounts[folder] = cnt;
  if (cnt !== expectedCount) errors.push(`Batch ${folder} count ${cnt} != ${expectedCount}`);
}
if (allArticles.length !== 200) errors.push(`Total published articles ${allArticles.length} != 200`);

const idSet = new Set(allArticles.map((a) => a.id));
for (let id = 1; id <= 200; id++) if (!idSet.has(id)) errors.push(`Missing article id=${id}`);

const art60 = allArticles.find((a) => a.id === 60);
const expectedTitle60 = '超高清在线影音动态缓冲区工作机理及平滑拖动进度条的带宽需求分析';
if (!art60 || art60.title !== expectedTitle60) errors.push(`Article #60 title mismatch: ${art60?.title}`);

const artPlan60 = planMap.get(60);
if (!artPlan60 || artPlan60.title !== expectedTitle60) errors.push(`Plan #60 title mismatch: ${artPlan60?.title}`);

// Check measurement & leak words on ID 41-200
const strictWords = ['实测', '亲测', '详测', '测得', '实盘', '跑分', '127.0.0.1', 'localhost', '最高指令', '母版', '15元', '15 元', 'ace668811', '未知', '不确定', '待核实'];
for (const a of allArticles) {
  const planItem = planMap.get(a.id);
  if (!planItem) {
    errors.push(`Missing plan entry for #${a.id}`);
    continue;
  }
  for (const k of ['batch', 'pillar', 'slug', 'targetUrl', 'title', 'primaryKeyword']) {
    if (a[k] !== planItem[k]) errors.push(`[#${a.id}] mismatch ${k}`);
  }
  const body = [
    a.title,
    a.answerFirst,
    ...(a.sections || []).flatMap((s) => [s.heading, ...(s.paragraphs || []), ...(s.table ? [...s.table.headers, ...s.table.rows.flat()] : [])]),
  ].join('\n');
  const fullText = [body, ...(a.faqs || []).flatMap((f) => [f.question, f.answer])].join('\n');
  const bodyHan = hanCount(body);
  if (a.id >= 141 && bodyHan < 1450) errors.push(`[#${a.id}] bodyHan=${bodyHan} < 1450`);
  if (!Array.isArray(a.faqs) || a.faqs.length !== 10) errors.push(`[#${a.id}] faq count=${a.faqs?.length} != 10`);
  if (a.id >= 41) {
    for (const w of strictWords) {
      if (fullText.includes(w)) errors.push(`[#${a.id}] strict forbidden token: ${w}`);
    }
  }
  if (/\*\*[^*\n]+\*\*/.test(fullText) || /`[^`\n]+`/.test(fullText)) {
    errors.push(`[#${a.id}] unrendered Markdown detected`);
  }
}

// 2. Check all 2,210 FAQs uniqueness & historical collision
const histSites = fs
  .readdirSync(CORPUS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'jiedianceshi2027.homes' && fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist')))
  .map((d) => d.name);

const histGramSet = new Set();
const histFaqSet = new Set();
for (const site of histSites) {
  for (const f of walkHtml(path.join(CORPUS_ROOT, site, 'dist'))) {
    const h = fs.readFileSync(f, 'utf8');
    const mainM = h.match(/<main[\s\S]*?<\/main>/i);
    for (const g of get8Grams(stripTags(mainM ? mainM[0] : h), false)) histGramSet.add(g);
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
            for (const q of c.mainEntity) if (q?.name) histFaqSet.add(stripTags(String(q.name)));
          }
        }
      } catch {}
    }
  }
}

const allSiteFaqs = [
  ...baseFaqs.map((f, idx) => ({ src: `base-${idx + 1}`, q: f.question.trim(), a: f.answer.trim() })),
  ...allArticles.flatMap((a) => a.faqs.map((f, i) => ({ src: `art-${a.id}-Q${i + 1}`, q: f.question.trim(), a: f.answer.trim() }))),
];
if (allSiteFaqs.length !== 2210) errors.push(`Total FAQs ${allSiteFaqs.length} != 2210`);

const seenQ = new Map();
const faqBigrams = allSiteFaqs.map((f) => bigrams(f.a));
function diceSets(A, B) {
  if (!A.size || !B.size) return 0;
  let ov = 0;
  for (const x of A) if (B.has(x)) ov++;
  return (2 * ov) / (A.size + B.size);
}
let maxFaqDice = 0;
let highDicePairs = 0;
let shortFaqAnswers = 0;
let histFaqCollisions = 0;
for (let i = 0; i < allSiteFaqs.length; i++) {
  const cur = allSiteFaqs[i];
  const ah = hanCount(cur.a);
  if (ah < 50) {
    shortFaqAnswers++;
    errors.push(`Short FAQ answer (${ah} < 50) at ${cur.src}`);
  }
  if (seenQ.has(cur.q)) errors.push(`Duplicate FAQ question "${cur.q}" at ${cur.src} & ${seenQ.get(cur.q)}`);
  seenQ.set(cur.q, cur.src);
  if (histFaqSet.has(cur.q)) {
    histFaqCollisions++;
    errors.push(`Historical FAQ collision at ${cur.src}`);
  }
  const Ai = faqBigrams[i];
  for (let j = i + 1; j < allSiteFaqs.length; j++) {
    const d = diceSets(Ai, faqBigrams[j]);
    if (d > maxFaqDice) maxFaqDice = d;
    if (d >= 0.80) {
      highDicePairs++;
      errors.push(`High FAQ answer similarity ${d.toFixed(3)}: ${cur.src} vs ${allSiteFaqs[j].src}`);
    }
  }
}

// 3. Built dist checks (243 HTML, 241 indexable, Sitemap parity, RSS, llms, Home, Hubs, 33-site page-level originality)
const htmlFiles = walkHtml(DIST);
if (htmlFiles.length !== 243) errors.push(`dist HTML count=${htmlFiles.length} != 243`);

const sitemapIndex = fs.existsSync(path.join(DIST, 'sitemap-index.xml')) ? fs.readFileSync(path.join(DIST, 'sitemap-index.xml'), 'utf8') : '';
const sitemap0 = fs.existsSync(path.join(DIST, 'sitemap-0.xml')) ? fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8') : '';
if (!sitemapIndex.includes('sitemap-0.xml')) errors.push('sitemap-index.xml missing sitemap-0.xml');
const sitemapUrls = [...sitemap0.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (sitemapUrls.length !== 241) errors.push(`Sitemap URL count=${sitemapUrls.length} != 241`);

const rssXml = fs.existsSync(path.join(DIST, 'rss.xml')) ? fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8') : '';
const rssItemCount = (rssXml.match(/<item>/g) || []).length;
if (rssItemCount !== 221) errors.push(`rss.xml items=${rssItemCount} != 221`);

const llmsTxt = fs.existsSync(path.join(DIST, 'llms.txt')) ? fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8') : '';
const llmsFull = fs.existsSync(path.join(DIST, 'llms-full.txt')) ? fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8') : '';
if (!llmsTxt.includes('200') || !llmsFull.includes('200')) errors.push('llms.txt or llms-full.txt missing 200 count');

const homeHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (!homeHtml.includes('200 篇已刊出')) errors.push('Homepage missing "200 篇已刊出"');
if (!homeHtml.includes('已发 60 / 60 篇')) errors.push('Homepage missing "已发 60 / 60 篇"');
if (!homeHtml.includes('@swbl1100')) errors.push('Homepage missing "@swbl1100"');

const reportHubHtml = fs.readFileSync(path.join(DIST, 'ceshi-baogao/index.html'), 'utf8');
const faqHubHtml = fs.readFileSync(path.join(DIST, 'baike-wenda/index.html'), 'utf8');
if (!faqHubHtml.includes('2210 组独立 FAQ') && !faqHubHtml.includes('2,210 组独立 FAQ')) {
  errors.push('baike-wenda/index.html missing 2210 FAQ count');
}
for (const a of allArticles) {
  if (!reportHubHtml.includes(a.targetUrl)) errors.push(`/ceshi-baogao/ missing link to #${a.id} ${a.targetUrl}`);
  if (!faqHubHtml.includes(`${a.targetUrl}#article-faq-${a.id}`)) errors.push(`/baike-wenda/ missing FAQ anchor for #${a.id}`);
}

let indexableChecked = 0;
for (const f of htmlFiles) {
  const h = fs.readFileSync(f, 'utf8');
  if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(h)) continue;
  indexableChecked++;
}
if (indexableChecked !== 241) errors.push(`indexableChecked=${indexableChecked} != 241`);

// Verify JSON-LD FAQ count on every built article page
let articleDomFaqErrors = 0;
for (const a of allArticles) {
  const p = path.join(DIST, a.targetUrl.replace(/^\/|\/$/g, ''), 'index.html');
  const h = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  const faqSec = h.match(new RegExp(`id=["']article-faq-${a.id}["']`, 'i'));
  if (!faqSec) {
    articleDomFaqErrors++;
    errors.push(`Built article #${a.id} missing #article-faq-${a.id}`);
  }
  const lds = h.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  let ldFaqCount = 0;
  for (const sc of lds) {
    try {
      const obj = JSON.parse(sc.replace(/<script[^>]*>|<\/script>/gi, '').trim());
      const st = Array.isArray(obj) ? [...obj] : [obj];
      while (st.length) {
        const c = st.pop();
        if (!c || typeof c !== 'object') continue;
        if (c['@graph']) st.push(...c['@graph']);
        if (c['@type'] === 'FAQPage' && Array.isArray(c.mainEntity)) ldFaqCount += c.mainEntity.length;
      }
    } catch {}
  }
  if (ldFaqCount !== 10) {
    articleDomFaqErrors++;
    errors.push(`Built article #${a.id} JSON-LD FAQ count=${ldFaqCount} != 10`);
  }
}

const origReport = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/reports/task01-originality-report.json'), 'utf8'));
const siteWideOverlapPct = origReport.siteWide.substantive8GramOverlapPct;
const maxPageOverlapPct = origReport.siteWide.top10ClosestPages[0]?.subPct ?? 0;
const maxPageOverlapPath = origReport.siteWide.top10ClosestPages[0]?.rel ?? '';
if (origReport.siteWide.pagesChecked !== 241) errors.push(`Originality report pagesChecked=${origReport.siteWide.pagesChecked} != 241`);
if (origReport.siteWide.pagesOver5Pct !== 0) errors.push(`Originality pagesOver5Pct=${origReport.siteWide.pagesOver5Pct} != 0`);
if (siteWideOverlapPct > 5.0) errors.push(`Site-wide substantive overlap=${siteWideOverlapPct}% > 5%`);

const summary = {
  generatedAt: new Date().toISOString(),
  batchCounts,
  totalArticles: allArticles.length,
  article60TitleVerified: art60?.title === expectedTitle60,
  totalFaqs: allSiteFaqs.length,
  shortFaqAnswers,
  maxFaqDice: Number(maxFaqDice.toFixed(4)),
  highDicePairs,
  histFaqCollisions,
  articleDomFaqErrors,
  distHtmlCount: htmlFiles.length,
  indexablePagesChecked: indexableChecked,
  sitemapUrls: sitemapUrls.length,
  rssItems: rssItemCount,
  historicalSitesCompared: histSites.length,
  historicalUniqueFaqsCompared: histFaqSet.size,
  rawSiteWideOverlapPct: origReport.siteWide.raw8GramOverlapPct,
  siteWideOverlapPct,
  maxPageOverlapPct,
  maxPageOverlapPath,
  pagesOver5Pct: origReport.siteWide.pagesOver5Pct,
  errorsCount: errors.length,
  errors,
};

fs.mkdirSync(path.join(ROOT, 'qa/reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'qa/reports/task02-04-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

if (errors.length > 0) process.exit(1);
