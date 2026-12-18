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
const batch2Plan = plan.filter((p) => p.batch === 'TASK 02-02');
const batch3Plan = plan.filter((p) => p.batch === 'TASK 02-03');
const cumulativePlan = [...batch1Plan, ...batch2Plan, ...batch3Plan];

const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const b2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const allBrands = [...b1, ...b2];

const assertions = [];
function check(name, ok, detail) {
  assertions.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name} -> ${detail}`);
}

const rssXml = fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8');
const llmsTxt = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
const llmsFullTxt = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8');
const sitemapXml = fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8');

const forbiddenPatterns = [
  '待核实', '尚未核实', '资料缺失', '证据不足', '未知', '不确定', '尚未确认', '信息不完整', '无法确认', '待验证', '内部审核中',
  '最高指令', '母版', '第十二部分', 'ace668811', '15元', '15 元',
  '二猫云', '瞬云', '云图', '鲲鹏加速', '星岛梦',
  '实测延迟', '实测下载', '实测速度', '跑分截图', '100%解锁', '永久解锁Netflix',
];

function inspectArticle(item) {
  const htmlPath = path.join(DIST, 'ceshi-baogao', item.slug, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    return { id: item.id, batch: item.batch, pillar: item.pillar, slug: item.slug, title: item.title, targetUrl: item.targetUrl, missing: true };
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const mainHtml = mainMatch ? mainMatch[0] : html;
  const articleHtml = mainHtml.replace(/<section[^>]*aria-label=["']延伸专题与核心工具导航["'][\s\S]*?<\/section>/i, '');
  const articleVisible = stripTags(articleHtml);

  const lds = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => {
      try {
        return JSON.parse(m[1].trim());
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const hasTechArticle = lds.some((o) => o['@type'] === 'TechArticle');
  const techArticleObj = lds.find((o) => o['@type'] === 'TechArticle');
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

  const badHits = forbiddenPatterns.filter((p) => articleVisible.includes(p));
  const rawMdHits = [];
  if (/\*\*[^*\n]+\*\*/.test(articleVisible)) rawMdHits.push('**bold**');
  if (/`[^`\n]+`/.test(articleVisible)) rawMdHits.push('`code`');
  if (/\[[^\]\n]+\]\(\/[^)\n]+\)/.test(articleVisible)) rawMdHits.push('[link](/url)');
  if (/\$[^$\n]+\$/.test(articleVisible)) rawMdHits.push('$latex$');

  const fullUrl = `${SITE_URL}${item.targetUrl}`;
  const canMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const canonicalOk = (canMatch?.[1]?.trim() || '') === fullUrl;
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Text = h1Matches.length === 1 ? stripTags(h1Matches[0][1]) : '';

  return {
    id: item.id,
    batch: item.batch,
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
    techHeadline: techArticleObj?.headline || '',
    hasBreadcrumb,
    canonicalOk,
    titleText: titleMatch ? stripTags(titleMatch[1]) : '',
    descriptionLength: descMatch ? descMatch[1].trim().length : 0,
    h1Count: h1Matches.length,
    h1Text,
    inSitemap: sitemapXml.includes(`<loc>${fullUrl}</loc>`),
    inRss: rssXml.includes(fullUrl),
    inLlms: llmsTxt.includes(fullUrl) && llmsFullTxt.includes(fullUrl),
    badHits,
    rawMdHits,
    faqs: ldFaqs.map((f) => ({ articleId: item.id, slug: item.slug, question: f.q, answer: f.a, han: hanCount(f.a) })),
  };
}

const inspectedAll140 = cumulativePlan.map(inspectArticle);
const batch1Inspected = inspectedAll140.filter((m) => m.batch === 'TASK 02-01');
const batch2Inspected = inspectedAll140.filter((m) => m.batch === 'TASK 02-02');
const batch3Inspected = inspectedAll140.filter((m) => m.batch === 'TASK 02-03');

const batch3Missing = batch3Inspected.filter((m) => m.missing).length;
const all140Missing = inspectedAll140.filter((m) => m.missing).length;
const batch1Faqs = batch1Inspected.flatMap((m) => m.faqs || []);
const batch2Faqs = batch2Inspected.flatMap((m) => m.faqs || []);
const batch3Faqs = batch3Inspected.flatMap((m) => m.faqs || []);

const batch3BadFaq = batch3Inspected.filter((m) => m.missing || m.faqCount !== 10 || m.minFaqHanChars < 50 || !m.domFaqParity).length;
const all140BadFaq = inspectedAll140.filter((m) => m.missing || m.faqCount !== 10 || m.minFaqHanChars < 50 || !m.domFaqParity).length;
const all140SeoFail = inspectedAll140.filter(
  (m) =>
    m.missing ||
    !m.hasTechArticle ||
    m.techHeadline !== m.title ||
    !m.hasBreadcrumb ||
    !m.canonicalOk ||
    m.h1Count !== 1 ||
    m.descriptionLength < 40 ||
    !m.inSitemap ||
    !m.inRss ||
    !m.inLlms
).length;
const all140TitleDupeCount = inspectedAll140.length - new Set(inspectedAll140.map((m) => m.titleText)).size;
const all140SlugDupeCount = inspectedAll140.length - new Set(inspectedAll140.map((m) => path.basename(m.targetUrl))).size;
const all140ForbiddenHits = inspectedAll140.reduce((s, m) => s + (m.badHits?.length || 0), 0);
const all140RawMdHits = inspectedAll140.reduce((s, m) => s + (m.rawMdHits?.length || 0), 0);

// Cumulative 1,610 FAQ uniqueness & similarity check (10 home + 200 brand + 200 b1 + 200 b2 + 1000 b3)
const baseFaqs = [...homeFaqs, ...allBrands.flatMap((b) => b.faqs)].map((f) => ({ source: 'base', question: f.question, answer: f.answer }));
const all1610Faqs = [
  ...baseFaqs,
  ...batch1Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
  ...batch2Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
  ...batch3Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
];
const qDupes1610 = all1610Faqs.length - new Set(all1610Faqs.map((f) => f.question.trim())).size;

// Compare 1,000 new Batch 3 FAQ answers pairwise against all 1,610 FAQs for near-duplicate >= 0.80
let highSimFaqPairs = 0;
let maxFaqAnsDice = 0;
const preBatch3Faqs = [
  ...baseFaqs,
  ...batch1Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
  ...batch2Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
];
for (let i = 0; i < batch3Faqs.length; i++) {
  const f1 = batch3Faqs[i];
  for (let j = i + 1; j < batch3Faqs.length; j++) {
    const d = dice(f1.answer, batch3Faqs[j].answer);
    if (d > maxFaqAnsDice) maxFaqAnsDice = d;
    if (d >= 0.8) highSimFaqPairs++;
  }
  for (const prev of preBatch3Faqs) {
    const d = dice(f1.answer, prev.answer);
    if (d > maxFaqAnsDice) maxFaqAnsDice = d;
    if (d >= 0.8) highSimFaqPairs++;
  }
}

// Historical 33-site 18,216 FAQ question check
const histDirs = fs
  .readdirSync(CORPUS_ROOT, { withFileTypes: true })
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
const histFaqCollisions = [...batch1Faqs, ...batch2Faqs, ...batch3Faqs].filter((f) => histFaqQSet.has(f.question.trim())).length;

// Read originality report across all pages, articles, and watch-list pages >= 4.00%
const origReport = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'task01-originality-report.json'), 'utf8'));
const allArtOrigRows = origReport.pageMetrics.filter((m) => m.rel.startsWith('/ceshi-baogao/') && m.rel !== '/ceshi-baogao/');
const batch3SlugSet = new Set(batch3Plan.map((p) => p.targetUrl));
const batch3OrigRows = allArtOrigRows.filter((m) => batch3SlugSet.has(m.rel));
const maxBatch3ArtSub = batch3OrigRows.length ? Math.max(...batch3OrigRows.map((m) => m.subPct)) : 999;
const maxAll140ArtSub = allArtOrigRows.length ? Math.max(...allArtOrigRows.map((m) => m.subPct)) : 999;
const pagesOver5Pct = origReport.pageMetrics.filter((m) => m.subPct > 5.0);
const pagesOver4Pct = origReport.pageMetrics
  .filter((m) => m.subPct >= 4.0)
  .sort((a, b) => b.subPct - a.subPct)
  .map((m) => ({ rel: m.rel, subPct: m.subPct, rawPct: m.rawPct, topSite: m.topSite }));

const watchPaths = [
  '/jichang-kucun/yinxingren/',
  '/fengxian-geli/',
  '/ceshi-baogao/dns-leak-remote-resolve-audit-steps/',
  '/jichang-kucun/guangnianti/',
  '/jichang-kucun/bianyuanjiedian/',
];
const watchListMetrics = watchPaths.map((rel) => {
  const hit = origReport.pageMetrics.find((m) => m.rel === rel);
  return hit ? { rel, subPct: hit.subPct, rawPct: hit.rawPct, topSite: hit.topSite } : { rel, missing: true };
});

// Verify homepage, report hub, and FAQ hub reflect 140 published articles & 100/100 Batch 3
const homeHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const reportsHubHtml = fs.readFileSync(path.join(DIST, 'ceshi-baogao', 'index.html'), 'utf8');
const faqHubHtml = fs.readFileSync(path.join(DIST, 'baike-wenda', 'index.html'), 'utf8');
const homeReflects140 =
  homeHtml.includes('140 篇已刊出') &&
  homeHtml.includes('已发 100 / 100 篇') &&
  batch3Plan.every((p) => homeHtml.includes(p.targetUrl));
const hubsReflect140 =
  reportsHubHtml.includes('140') &&
  batch3Plan.every((p) => reportsHubHtml.includes(p.targetUrl)) &&
  faqHubHtml.includes('1610') &&
  batch3Plan.every((p) => faqHubHtml.includes(`${p.targetUrl}#article-faq-${p.id}`));

check(
  'Batch 02-03 All 100 New Articles (ID 41-140) & Cumulative 140/200 Built',
  batch3Missing === 0 && batch3Inspected.length === 100 && all140Missing === 0 && inspectedAll140.length === 140,
  `batch3Built=${100 - batch3Missing}/100, cumulativeBuilt=${140 - all140Missing}/140`
);
check(
  'All 100 New Articles & 140 Cumulative Have 10 FAQs (>=50 Han Chars) & DOM/JSON-LD Parity',
  batch3BadFaq === 0 && all140BadFaq === 0 && batch3Faqs.length === 1000,
  `batch3Faqs=${batch3Faqs.length}, minHanAcross1000=${batch3Faqs.length ? Math.min(...batch3Faqs.map((x) => x.han)) : 0}, badBatch3=${batch3BadFaq}, badAll140=${all140BadFaq}`
);
check(
  'All 1,610 Site FAQs Unique & Zero Historical 33-Site Collisions',
  all1610Faqs.length === 1610 && qDupes1610 === 0 && histFaqCollisions === 0 && highSimFaqPairs === 0,
  `totalFaqs=${all1610Faqs.length}, dupes1610=${qDupes1610}, histCollisions=${histFaqCollisions}, ansHighSimGe080=${highSimFaqPairs}, maxAnsDice=${maxFaqAnsDice.toFixed(4)}`
);
check(
  'All 140 Articles SEO, Schema, Canonical, H1, Sitemap, RSS, llms, Hubs & Homepage Links',
  all140SeoFail === 0 && all140TitleDupeCount === 0 && all140SlugDupeCount === 0 && homeReflects140 && hubsReflect140,
  `seoIndexFailures=${all140SeoFail}, titleDupes=${all140TitleDupeCount}, slugDupes=${all140SlugDupeCount}, homeUpdatedFor140=${homeReflects140}, hubsUpdatedFor140=${hubsReflect140}`
);
check(
  'Zero Forbidden Terms, Fabricated Metrics or Unrendered Markdown Across All 140 Articles',
  all140ForbiddenHits === 0 && all140RawMdHits === 0,
  `forbiddenHits=${all140ForbiddenHits}, rawMarkdownHits=${all140RawMdHits}`
);
check(
  'Batch 02-03 (100 Articles) & Cumulative (140 Articles + Whole Site) Pass <=5.00% Originality Gate',
  batch3OrigRows.length === 100 &&
    allArtOrigRows.length === 140 &&
    maxBatch3ArtSub <= 5.0 &&
    maxAll140ArtSub <= 5.0 &&
    pagesOver5Pct.length === 0,
  `checkedBatch3=${batch3OrigRows.length}/100 (max=${maxBatch3ArtSub.toFixed(2)}%), checkedAll140=${allArtOrigRows.length}/140 (max=${maxAll140ArtSub.toFixed(2)}%), pagesOver5Pct=${pagesOver5Pct.length}, pagesGe4Pct=${pagesOver4Pct.length}`
);

const summary = {
  generatedAt: new Date().toISOString(),
  batch: 'TASK 02-03',
  cumulativeProgress: `${140 - all140Missing}/200`,
  batch3ArticlesCount: batch3Inspected.length,
  cumulativeArticlesCount: inspectedAll140.length,
  totalNewFaqs: batch3Faqs.length,
  totalSiteFaqsCumulative: all1610Faqs.length,
  minBodyHanCharsBatch3: Math.min(...batch3Inspected.map((m) => m.bodyHanChars || 0)),
  avgBodyHanCharsBatch3: Math.round(batch3Inspected.reduce((s, m) => s + (m.bodyHanChars || 0), 0) / batch3Inspected.length),
  minTotalArticleHanCharsBatch3: Math.min(...batch3Inspected.map((m) => m.totalVisibleHanChars || 0)),
  avgTotalArticleHanCharsBatch3: Math.round(
    batch3Inspected.reduce((s, m) => s + (m.totalVisibleHanChars || 0), 0) / batch3Inspected.length
  ),
  minFaqHanCharsAcrossNew1000: Math.min(...batch3Faqs.map((x) => x.han)),
  maxFaqAnswerDice: Number(maxFaqAnsDice.toFixed(4)),
  maxBatch3ArticleSubOverlap33SitesPct: maxBatch3ArtSub,
  maxAll140ArticleSubOverlap33SitesPct: maxAll140ArtSub,
  siteWideSubOverlap33SitesPct: origReport.siteSubOverlapPct ?? origReport.siteWideSubPct ?? null,
  pagesOver5PctCount: pagesOver5Pct.length,
  pagesOver4Pct,
  watchListMetrics,
  assertions,
  articlesBatch3: batch3Inspected.map(({ faqs: _omit, ...m }) => {
    const orig = allArtOrigRows.find((o) => o.rel === m.targetUrl);
    return { ...m, subOverlapPct: orig?.subPct ?? null, rawOverlapPct: orig?.rawPct ?? null, closestHistSite: orig?.topSite ?? null };
  }),
};

fs.writeFileSync(path.join(REPORTS_DIR, 'task02-03-summary.json'), JSON.stringify(summary, null, 2), 'utf8');

if (assertions.some((a) => a.status !== 'PASS')) {
  console.error('TASK 02-03 VERIFY FAILED');
  process.exit(1);
}
console.log('TASK 02-03 VERIFY PASSED (6/6 assertions PASS).');
