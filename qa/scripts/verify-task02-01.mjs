import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const CORPUS_ROOT = 'D:\\公司赞助';
const SITE_URL = 'https://jiedianceshi2027.homes';

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hanCount(s) {
  return (s.match(/[\u4e00-\u9fff]/g) || []).length;
}

function bigrams(s) {
  const c = s.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const set = new Set();
  for (let i = 0; i < c.length - 1; i++) set.add(c.slice(i, i + 2));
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

const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8')).plans;
const batch1Plan = plan.filter((p) => p.batch === 'TASK 02-01');
const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const b2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const allBrands = [...b1, ...b2];

const assertions = [];
function check(name, ok, detail) {
  assertions.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name} -> ${detail}`);
}

// Verify all 20 built batch-1 article HTML files & collect exact metrics
const rssXml = fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8');
const llmsTxt = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
const llmsFullTxt = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8');
const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8');

const articleMetrics = [];
const articleFaqsCollected = [];
const forbiddenPatterns = [
  '待核实', '尚未核实', '资料缺失', '证据不足', '未知', '不确定', '尚未确认', '信息不完整', '无法确认', '待验证', '内部审核中',
  '最高指令', '母版', '第十二部分', 'ace668811', '15元', '15 元',
  '二猫云', '瞬云', '云图', '鲲鹏加速', '星岛梦',
  '实测延迟', '实测下载', '实测速度', '跑分截图', '100%解锁', '永久解锁Netflix',
];

for (const item of batch1Plan) {
  const htmlPath = path.join(DIST, 'ceshi-baogao', item.slug, 'index.html');
  const exists = fs.existsSync(htmlPath);
  if (!exists) {
    articleMetrics.push({ id: item.id, slug: item.slug, missing: true });
    continue;
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const mainHtml = mainMatch ? mainMatch[0] : html;
  const articleHtml = mainHtml.replace(/<section[^>]*aria-label=["']延伸专题与核心工具导航["'][\s\S]*?<\/section>/i, '');
  const articleVisible = stripTags(articleHtml);

  const lds = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return JSON.parse(m[1].trim()); } catch { return null; }
  }).filter(Boolean);

  const hasTechArticle = lds.some((o) => o['@type'] === 'TechArticle');
  const hasBreadcrumb = lds.some((o) => o['@type'] === 'BreadcrumbList');
  const faqObj = lds.find((o) => o['@type'] === 'FAQPage');
  const ldFaqs = Array.isArray(faqObj?.mainEntity)
    ? faqObj.mainEntity.map((q) => ({ q: String(q.name || '').trim(), a: String(q.acceptedAnswer?.text || '').trim() }))
    : [];

  const domFaqQs = [...articleHtml.matchAll(/<h[23][^>]*class=["'][^"']*jdcs-faq-q[^"']*["'][^>]*>([\s\S]*?)<\/h[23]>/gi)].map((m) =>
    stripTags(m[1]).replace(/^Q\d+\.\s*/, '').trim()
  );
  const domFaqAs = [...articleHtml.matchAll(/<p[^>]*class=["'][^"']*jdcs-faq-reply[^"']*["'][^>]*>([\s\S]*?)<\/p>/gi)].map((m) =>
    stripTags(m[1]).trim()
  );

  const domParity =
    ldFaqs.length === 10 &&
    domFaqQs.length === 10 &&
    domFaqAs.length === 10 &&
    ldFaqs.every((f, idx) => f.q === domFaqQs[idx] && f.a === domFaqAs[idx]);

  const faqOnlyHan = domFaqAs.reduce((s, a) => s + hanCount(a), 0);
  const minFaqHan = domFaqAs.length ? Math.min(...domFaqAs.map(hanCount)) : 0;
  const totalArticleHan = hanCount(articleVisible);
  const bodyOnlyHan = totalArticleHan - faqOnlyHan;

  for (const f of ldFaqs) {
    articleFaqsCollected.push({ articleId: item.id, slug: item.slug, question: f.q, answer: f.a, han: hanCount(f.a) });
  }

  const badHits = forbiddenPatterns.filter((p) => articleVisible.includes(p));
  const fullUrl = `${SITE_URL}${item.targetUrl}`;
  const canMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const canonicalOk = (canMatch?.[1]?.trim() || '') === fullUrl;
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];

  articleMetrics.push({
    id: item.id,
    pillar: item.pillar,
    slug: item.slug,
    title: item.title,
    targetUrl: item.targetUrl,
    missing: false,
    bodyHanChars: bodyOnlyHan,
    totalVisibleHanChars: totalArticleHan,
    visibleCharsTotal: articleVisible.replace(/\s+/g, '').length,
    faqCount: ldFaqs.length,
    minFaqHanChars: minFaqHan,
    domFaqParity: domParity,
    hasTechArticle,
    hasBreadcrumb,
    canonicalOk,
    titleText: titleMatch ? stripTags(titleMatch[1]) : '',
    h1Count: h1Matches.length,
    inSitemap: sitemapXml.includes(`<loc>${fullUrl}</loc>`),
    inRss: rssXml.includes(fullUrl),
    inLlms: llmsTxt.includes(fullUrl) && llmsFullTxt.includes(fullUrl),
    badHits,
  });
}

// Check uniqueness & similarity across ALL 410 FAQs + 18,216 historical FAQs
const baseFaqs = [...homeFaqs, ...allBrands.flatMap((b) => b.faqs)].map((f) => ({ source: 'base', question: f.question, answer: f.answer }));
const all410Faqs = [...baseFaqs, ...articleFaqsCollected.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer }))];
const qDupes410 = all410Faqs.length - new Set(all410Faqs.map((f) => f.question.trim())).size;

// Compare new 200 FAQ answers pairwise against all 410 FAQs for near-duplicate >= 0.80
let highSimFaqPairs = 0;
let maxFaqAnsDice = 0;
for (let i = 0; i < articleFaqsCollected.length; i++) {
  const f1 = articleFaqsCollected[i];
  for (let j = i + 1; j < articleFaqsCollected.length; j++) {
    const d = dice(f1.answer, articleFaqsCollected[j].answer);
    if (d > maxFaqAnsDice) maxFaqAnsDice = d;
    if (d >= 0.8) highSimFaqPairs++;
  }
  for (const bf of baseFaqs) {
    const d = dice(f1.answer, bf.answer);
    if (d > maxFaqAnsDice) maxFaqAnsDice = d;
    if (d >= 0.8) highSimFaqPairs++;
  }
}

// Compare new 200 FAQ questions against all 33 historical sites
const histDirs = fs.readdirSync(CORPUS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'jiedianceshi2027.homes' && fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist')))
  .map((d) => d.name);
const histFaqQSet = new Set();
function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'pagefind' || e.name === '_astro') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.isFile() && e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
for (const site of histDirs) {
  for (const f of walkHtml(path.join(CORPUS_ROOT, site, 'dist'))) {
    const h = fs.readFileSync(f, 'utf8');
    const lds = h.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const s of lds) {
      try {
        const obj = JSON.parse(s.replace(/<script[^>]*>|<\/script>/gi, '').trim());
        const st = Array.isArray(obj) ? [...obj] : [obj];
        while (st.length) {
          const cur = st.pop();
          if (!cur || typeof cur !== 'object') continue;
          if (cur['@graph']) st.push(...cur['@graph']);
          if (cur['@type'] === 'FAQPage' && Array.isArray(cur.mainEntity)) {
            for (const q of cur.mainEntity) if (q?.name) histFaqQSet.add(stripTags(String(q.name)));
          }
        }
      } catch {}
    }
  }
}
const histFaqCollisions = articleFaqsCollected.filter((f) => histFaqQSet.has(f.question.trim())).length;

// Read originality report for those 20 pages too
const origReport = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'task01-originality-report.json'), 'utf8'));
const artOrigRows = origReport.pageMetrics.filter((m) => m.rel.startsWith('/ceshi-baogao/') && m.rel !== '/ceshi-baogao/');
const maxArtOrigSub = artOrigRows.length ? Math.max(...artOrigRows.map((m) => m.subPct)) : 999;

const missingCount = articleMetrics.filter((a) => a.missing).length;
const badFaqCount = articleMetrics.filter((a) => a.faqCount !== 10 || a.minFaqHanChars < 50 || !a.domFaqParity).length;
const seoFailCount = articleMetrics.filter((a) => !a.hasTechArticle || !a.hasBreadcrumb || !a.canonicalOk || a.h1Count !== 1 || !a.inSitemap || !a.inRss || !a.inLlms).length;
const forbiddenHitsTotal = articleMetrics.reduce((s, a) => s + (a.badHits?.length || 0), 0);

check('Batch 02-01 All 20 Articles Built', missingCount === 0 && articleMetrics.length === 20, `built=${20 - missingCount}/20`);
check('All 20 Articles Have 10 FAQs (>=50 Han Chars) & DOM/JSON-LD Parity', badFaqCount === 0 && articleFaqsCollected.length === 200, `batchFaqs=${articleFaqsCollected.length}, minHanAcross200=${Math.min(...articleFaqsCollected.map((x) => x.han))}, badPages=${badFaqCount}`);
check('All 410 Site FAQs Unique & Zero Historical Collisions', qDupes410 === 0 && histFaqCollisions === 0 && highSimFaqPairs === 0, `total410Dupes=${qDupes410}, histCollisions=${histFaqCollisions}, ansHighSimGe080=${highSimFaqPairs}, maxAnsDice=${maxFaqAnsDice.toFixed(4)}`);
check('Articles TechArticle, Breadcrumb, H1, Canonical, Sitemap, RSS & llms', seoFailCount === 0, `seoIndexFailures=${seoFailCount}`);
check('Zero Fabricated Metrics or Forbidden Terms Across 20 Articles', forbiddenHitsTotal === 0, `forbiddenHits=${forbiddenHitsTotal}`);
check('All 20 Article Pages Pass 33-Site <=5.00% Originality Gate', artOrigRows.length === 20 && maxArtOrigSub <= 5.0, `checked=${artOrigRows.length}, maxArticleSubOverlap=${maxArtOrigSub.toFixed(2)}%`);

const summary = {
  generatedAt: new Date().toISOString(),
  batch: 'TASK 02-01',
  articlesCount: articleMetrics.length,
  totalNewFaqs: articleFaqsCollected.length,
  totalSiteFaqsAfterBatch1: all410Faqs.length,
  minBodyHanChars: Math.min(...articleMetrics.map((m) => m.bodyHanChars || 0)),
  minTotalArticleHanChars: Math.min(...articleMetrics.map((m) => m.totalVisibleHanChars || 0)),
  avgTotalArticleHanChars: Math.round(articleMetrics.reduce((s, m) => s + (m.totalVisibleHanChars || 0), 0) / articleMetrics.length),
  minFaqHanCharsAcross200: Math.min(...articleFaqsCollected.map((x) => x.han)),
  maxArticleSubOverlap33SitesPct: maxArtOrigSub,
  assertions,
  articles: articleMetrics.map((m) => {
    const orig = artOrigRows.find((o) => o.rel === m.targetUrl);
    return { ...m, subOverlapPct: orig?.subPct ?? null, rawOverlapPct: orig?.rawPct ?? null, closestHistSite: orig?.topSite ?? null };
  }),
};

fs.writeFileSync(path.join(REPORTS_DIR, 'task02-01-summary.json'), JSON.stringify(summary, null, 2), 'utf8');

if (assertions.some((a) => a.status !== 'PASS')) {
  console.error('TASK 02-01 VERIFY FAILED');
  process.exit(1);
}
console.log('TASK 02-01 VERIFY PASSED (6/6 assertions PASS).');
