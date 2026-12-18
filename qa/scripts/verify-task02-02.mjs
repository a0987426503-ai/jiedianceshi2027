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
const cumulativePlan = [...batch1Plan, ...batch2Plan];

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

const inspectedAll40 = cumulativePlan.map(inspectArticle);
const batch1Inspected = inspectedAll40.filter((m) => m.batch === 'TASK 02-01');
const batch2Inspected = inspectedAll40.filter((m) => m.batch === 'TASK 02-02');

// Check Article #3 small title fix specifically
const art3 = batch1Inspected.find((m) => m.id === 3);
const art3ExpectedTitle = '傍晚二十至二十三时宽带繁忙期抖动方差及重传率本地检测及记录方法';
const art3HtmlRaw = fs.existsSync(path.join(DIST, 'ceshi-baogao/peak-hour-jitter-variance-logging-guide/index.html'))
  ? fs.readFileSync(path.join(DIST, 'ceshi-baogao/peak-hour-jitter-variance-logging-guide/index.html'), 'utf8')
  : '';
const art3FixOk =
  Boolean(art3) &&
  !art3.missing &&
  art3.title === art3ExpectedTitle &&
  art3.h1Text === art3ExpectedTitle &&
  art3.techHeadline === art3ExpectedTitle &&
  art3.titleText.includes(art3ExpectedTitle) &&
  !art3HtmlRaw.includes('实测手记');

check(
  'Article #3 Title Correction Applied Without Fabricated Metrics',
  art3FixOk,
  `h1="${art3?.h1Text || ''}", titleMatch=${art3?.titleText.includes(art3ExpectedTitle)}, oldTitleRemains=${art3HtmlRaw.includes('实测手记')}`
);

// Batch 2 (IDs 21-40) build & content gates
const batch2Missing = batch2Inspected.filter((m) => m.missing).length;
const all40Missing = inspectedAll40.filter((m) => m.missing).length;
const batch2Faqs = batch2Inspected.flatMap((m) => m.faqs || []);
const batch1Faqs = batch1Inspected.flatMap((m) => m.faqs || []);

const batch2BadFaq = batch2Inspected.filter((m) => m.missing || m.faqCount !== 10 || m.minFaqHanChars < 50 || !m.domFaqParity).length;
const all40SeoFail = inspectedAll40.filter(
  (m) => m.missing || !m.hasTechArticle || !m.hasBreadcrumb || !m.canonicalOk || m.h1Count !== 1 || m.descriptionLength < 40 || !m.inSitemap || !m.inRss || !m.inLlms
).length;
const all40TitleDupeCount = inspectedAll40.length - new Set(inspectedAll40.map((m) => m.titleText)).size;
const all40DescDupeCount = inspectedAll40.length - new Set(inspectedAll40.map((m) => path.basename(m.targetUrl))).size;
const all40ForbiddenHits = inspectedAll40.reduce((s, m) => s + (m.badHits?.length || 0), 0);
const all40RawMdHits = inspectedAll40.reduce((s, m) => s + (m.rawMdHits?.length || 0), 0);

// Cumulative 610 FAQ uniqueness & similarity check (10 home + 200 brand + 200 batch1 + 200 batch2)
const baseFaqs = [...homeFaqs, ...allBrands.flatMap((b) => b.faqs)].map((f) => ({ source: 'base', question: f.question, answer: f.answer }));
const all610Faqs = [
  ...baseFaqs,
  ...batch1Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
  ...batch2Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer })),
];
const qDupes610 = all610Faqs.length - new Set(all610Faqs.map((f) => f.question.trim())).size;

// Compare 200 new Batch 2 FAQ answers pairwise against all 610 FAQs for near-duplicate >= 0.80
let highSimFaqPairs = 0;
let maxFaqAnsDice = 0;
const preBatch2Faqs = [...baseFaqs, ...batch1Faqs.map((f) => ({ source: `art-${f.articleId}`, question: f.question, answer: f.answer }))];
for (let i = 0; i < batch2Faqs.length; i++) {
  const f1 = batch2Faqs[i];
  for (let j = i + 1; j < batch2Faqs.length; j++) {
    const d = dice(f1.answer, batch2Faqs[j].answer);
    if (d > maxFaqAnsDice) maxFaqAnsDice = d;
    if (d >= 0.8) highSimFaqPairs++;
  }
  for (const prev of preBatch2Faqs) {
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
const histFaqCollisions = [...batch1Faqs, ...batch2Faqs].filter((f) => histFaqQSet.has(f.question.trim())).length;

// Read originality report for all 40 articles + batch 2 20 articles
const origReport = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'task01-originality-report.json'), 'utf8'));
const allArtOrigRows = origReport.pageMetrics.filter((m) => m.rel.startsWith('/ceshi-baogao/') && m.rel !== '/ceshi-baogao/');
const batch2SlugSet = new Set(batch2Plan.map((p) => p.targetUrl));
const batch2OrigRows = allArtOrigRows.filter((m) => batch2SlugSet.has(m.rel));
const maxBatch2ArtSub = batch2OrigRows.length ? Math.max(...batch2OrigRows.map((m) => m.subPct)) : 999;
const maxAll40ArtSub = allArtOrigRows.length ? Math.max(...allArtOrigRows.map((m) => m.subPct)) : 999;

// Verify homepage dynamically reflects 20/20 for TASK 02-01, 20/20 for TASK 02-02, and 40 published articles total
const homeHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const homeReflects40 = homeHtml.includes('40 篇已刊出') && homeHtml.includes('已发 20 / 20 篇') && batch2Plan.every((p) => homeHtml.includes(p.targetUrl));

check(
  'Batch 02-02 All 20 New Articles (ID 21-40) & Cumulative 40/200 Built',
  batch2Missing === 0 && batch2Inspected.length === 20 && all40Missing === 0 && inspectedAll40.length === 40,
  `batch2Built=${20 - batch2Missing}/20, cumulativeBuilt=${40 - all40Missing}/40`
);
check(
  'All 20 New Articles Have 10 FAQs (>=50 Han Chars) & DOM/JSON-LD Parity',
  batch2BadFaq === 0 && batch2Faqs.length === 200,
  `batch2Faqs=${batch2Faqs.length}, minHanAcross200=${batch2Faqs.length ? Math.min(...batch2Faqs.map((x) => x.han)) : 0}, badPages=${batch2BadFaq}`
);
check(
  'All 610 Site FAQs Unique & Zero Historical 33-Site Collisions',
  all610Faqs.length === 610 && qDupes610 === 0 && histFaqCollisions === 0 && highSimFaqPairs === 0,
  `totalFaqs=${all610Faqs.length}, dupes610=${qDupes610}, histCollisions=${histFaqCollisions}, ansHighSimGe080=${highSimFaqPairs}, maxAnsDice=${maxFaqAnsDice.toFixed(4)}`
);
check(
  'All 40 Articles SEO, Schema, Canonical, H1, Sitemap, RSS, llms & Homepage Links',
  all40SeoFail === 0 && all40TitleDupeCount === 0 && all40DescDupeCount === 0 && homeReflects40,
  `seoIndexFailures=${all40SeoFail}, titleDupes=${all40TitleDupeCount}, homeUpdatedFor40=${homeReflects40}`
);
check(
  'Zero Forbidden Terms, Fabricated Metrics or Unrendered Markdown Across All 40 Articles',
  all40ForbiddenHits === 0 && all40RawMdHits === 0,
  `forbiddenHits=${all40ForbiddenHits}, rawMarkdownHits=${all40RawMdHits}`
);
check(
  'Batch 02-02 (20 Articles) & Cumulative (40 Articles) Pass <=5.00% Originality Gate',
  batch2OrigRows.length === 20 && allArtOrigRows.length === 40 && maxBatch2ArtSub <= 5.0 && maxAll40ArtSub <= 5.0,
  `checkedBatch2=${batch2OrigRows.length}/20 (max=${maxBatch2ArtSub.toFixed(2)}%), checkedAll40=${allArtOrigRows.length}/40 (max=${maxAll40ArtSub.toFixed(2)}%)`
);

const summary = {
  generatedAt: new Date().toISOString(),
  batch: 'TASK 02-02',
  cumulativeProgress: `${40 - all40Missing}/200`,
  article3FixVerified: art3FixOk,
  batch2ArticlesCount: batch2Inspected.length,
  cumulativeArticlesCount: inspectedAll40.length,
  totalNewFaqs: batch2Faqs.length,
  totalSiteFaqsCumulative: all610Faqs.length,
  minBodyHanCharsBatch2: Math.min(...batch2Inspected.map((m) => m.bodyHanChars || 0)),
  minTotalArticleHanCharsBatch2: Math.min(...batch2Inspected.map((m) => m.totalVisibleHanChars || 0)),
  avgTotalArticleHanCharsBatch2: Math.round(
    batch2Inspected.reduce((s, m) => s + (m.totalVisibleHanChars || 0), 0) / batch2Inspected.length
  ),
  minFaqHanCharsAcrossNew200: Math.min(...batch2Faqs.map((x) => x.han)),
  maxBatch2ArticleSubOverlap33SitesPct: maxBatch2ArtSub,
  maxAll40ArticleSubOverlap33SitesPct: maxAll40ArtSub,
  siteWideSubOverlap33SitesPct: origReport.siteSubOverlapPct ?? origReport.siteWideSubPct ?? null,
  assertions,
  articles: batch2Inspected.map(({ faqs: _omit, ...m }) => {
    const orig = allArtOrigRows.find((o) => o.rel === m.targetUrl);
    return { ...m, subOverlapPct: orig?.subPct ?? null, rawOverlapPct: orig?.rawPct ?? null, closestHistSite: orig?.topSite ?? null };
  }),
};

fs.writeFileSync(path.join(REPORTS_DIR, 'task02-02-summary.json'), JSON.stringify(summary, null, 2), 'utf8');

if (assertions.some((a) => a.status !== 'PASS')) {
  console.error('TASK 02-02 VERIFY FAILED');
  process.exit(1);
}
console.log('TASK 02-02 VERIFY PASSED (7/7 assertions PASS).');
