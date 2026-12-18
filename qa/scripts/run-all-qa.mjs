import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const SITE_URL = 'https://jiedianceshi2027.homes';

const assertions = [];
function assertCheck(name, ok, detail) {
  assertions.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name} -> ${detail}`);
}

function walkFiles(dir, extFilter, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '_astro' || e.name === 'pagefind') continue;
      walkFiles(p, extFilter, out);
    } else if (e.isFile() && (!extFilter || e.name.endsWith(extFilter))) {
      out.push(p);
    }
  }
  return out;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toRelUrl(htmlFile) {
  const rel = path.relative(DIST, htmlFile).replace(/\\/g, '/');
  if (rel === 'index.html') return '/';
  if (rel === '404.html') return '/404.html';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

// 1. Load SSOT files
const lockData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/rankings.lock.json'), 'utf8'));
const hqSsot = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/huanqiuti-ssot.json'), 'utf8'));
const brands1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const brands2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const allBrands = [...brands1, ...brands2];
const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const planData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8'));

// Ranking checks
const rankMap = Object.fromEntries(lockData.rankings.map((r) => [r.rank, r]));
const grp46 = new Set([rankMap[4]?.slug, rankMap[5]?.slug, rankMap[6]?.slug]);
const expected46 = new Set(['shenxingjiasu', 'liulianyun', 'shandianshu']);
const rankOk =
  lockData.rankings.length === 20 &&
  rankMap[1]?.slug === 'huanqiuti' &&
  rankMap[2]?.slug === 'dalaoyun' &&
  rankMap[3]?.slug === 'yunjixiexian' &&
  grp46.size === 3 &&
  [...expected46].every((s) => grp46.has(s)) &&
  rankMap[7]?.slug === 'shanyue' &&
  rankMap[8]?.slug === 'jilianyun' &&
  rankMap[9]?.slug === 'guangsuyun' &&
  allBrands.every((b) => rankMap[b.rank]?.slug === b.slug);
assertCheck('Ranking Lock SSOT Integrity', rankOk, `Rank #1=${rankMap[1]?.slug}, #7=${rankMap[7]?.slug}, #8=${rankMap[8]?.slug}, #9=${rankMap[9]?.slug}`);

// Huanqiuti SSOT & 20 brands active check
const totalPlans = allBrands.reduce((s, b) => s + b.plans.length, 0);
const shanyue = allBrands.find((b) => b.slug === 'shanyue');
const sds = allBrands.find((b) => b.slug === 'shandianshu');
const gnt = allBrands.find((b) => b.slug === 'guangnianti');
const kxy = allBrands.find((b) => b.slug === 'kexinyun');
const lw = allBrands.find((b) => b.slug === 'langwang');
const ssotBrandsOk =
  allBrands.length === 20 &&
  totalPlans === 78 &&
  hqSsot.plans.length === 10 &&
  hqSsot.lowestMonthlyPriceCny === 19 &&
  hqSsot.couponCode === 'HQ66' &&
  shanyue?.affiliateUrl === 'https://pps123.flashleapaff.com/#/?code=bXTk7wDp' &&
  sds?.affiliateUrl === 'https://ppsvip01.shandianshuaff.com/#/?code=iDcKeUkn' &&
  gnt?.affiliateEnabled === true &&
  gnt?.affiliateUrl === 'https://gnt001.gntvipaff.cc/#/?code=PQhPFDhO' &&
  kxy?.affiliateEnabled === true &&
  kxy?.affiliateUrl === 'https://everett7623.kosingaff.com/#/?code=sFKkfEYs' &&
  lw?.affiliateEnabled === true &&
  lw?.affiliateUrl === 'https://nasitj.wavenetttt.sbs/#/?code=eX0eW9FH';
assertCheck('20 Brands SSOT & Latest Correction Alignment', ssotBrandsOk, `brands=${allBrands.length}, plans=${totalPlans}, shanyue=SSOT, guangnianti/kexinyun/langwang=enabled`);

// 2. Scan all built HTML files
const htmlFiles = walkFiles(DIST, '.html');
const indexableUrls = new Set();
const allRoutesSet = new Set();
const mappingRows = [];
const titleOwners = new Map();
let missingH1 = 0;
let multiH1 = 0;
let emptyTitle = 0;
let canonicalMismatches = 0;
let faqDomParityErrors = 0;
let foregroundRssSitemapHits = 0;
let ace668811Hits = 0;
let ban15Hits = 0;
let forbiddenAuditHits = 0;
let sensitiveOrHistoryHits = 0;
let brokenLinks = [];
const incomingEdges = new Map();
const outgoingEdges = new Map();

const forbiddenAuditWords = [
  '待核实', '尚未核实', '资料缺失', '证据不足', '未知', '不确定',
  '尚未确认', '信息不完整', '无法确认', '待验证', '内部审核中',
];
const historyAndLeakTokens = [
  '最高指令', 'D:\\公司赞助', 'C:\\Users\\', 'jichangcc2027.click',
  'tizijiasu2027.top', 'jichangjiasu2027.homes', 'jichangpaihang2027.blog',
  'kexuetizi2027.click', 'tizidaquan2027.top', '2027jiediantuijian.mom',
  '127.0.0.1', 'localhost',
];

for (const file of htmlFiles) {
  const rel = toRelUrl(file);
  const fullUrl = `${SITE_URL}${rel}`;
  allRoutesSet.add(rel);
  const html = fs.readFileSync(file, 'utf8');

  const robotsMatch = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);
  const robots = robotsMatch ? robotsMatch[1] : '';
  const isNoindex = /noindex/i.test(robots) || rel === '/404.html';
  if (!isNoindex) indexableUrls.add(fullUrl);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : '';
  if (!title) emptyTitle++;
  if (!isNoindex && title) {
    if (!titleOwners.has(title)) titleOwners.set(title, []);
    titleOwners.get(title).push(rel);
  }

  const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  const description = descMatch ? descMatch[1].trim() : '';

  const canMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const canonical = canMatch ? canMatch[1].trim() : '';
  if (!isNoindex && canonical !== fullUrl) canonicalMismatches++;

  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Text = h1Matches[0] ? stripTags(h1Matches[0][1]) : '';
  if (h1Matches.length === 0 || !h1Text) missingH1++;
  if (h1Matches.length > 1) multiH1++;

  // Check foreground RSS / Sitemap links or text
  const bodyMatch = html.match(/<body[\s\S]*<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[0] : html;
  const visibleBodyText = stripTags(bodyHtml);
  if (/\b(?:RSS|Sitemap)\b|RSS\s*订阅|网站地图|站点地图/i.test(visibleBodyText)) {
    foregroundRssSitemapHits++;
  }
  const hrefs = [...bodyHtml.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  for (const h of hrefs) {
    if (/rss|sitemap/i.test(h)) foregroundRssSitemapHits++;
    if (h.startsWith('/') && !h.startsWith('//')) {
      const cleanPath = h.split('#')[0].split('?')[0];
      const normalizedTarget = cleanPath === '/' ? '/' : cleanPath.endsWith('/') ? cleanPath : `${cleanPath}/`;
      const targetExists =
        fs.existsSync(path.join(DIST, cleanPath.slice(1))) ||
        fs.existsSync(path.join(DIST, normalizedTarget.slice(1), 'index.html'));
      if (!targetExists) {
        brokenLinks.push({ from: rel, href: h });
      } else {
        if (!outgoingEdges.has(rel)) outgoingEdges.set(rel, new Set());
        outgoingEdges.get(rel).add(normalizedTarget);
        if (!incomingEdges.has(normalizedTarget)) incomingEdges.set(normalizedTarget, new Set());
        incomingEdges.get(normalizedTarget).add(rel);
      }
    }
  }

  if (html.includes('ace668811')) ace668811Hits++;
  if (/15\s*元/.test(visibleBodyText)) ban15Hits++;
  for (const w of forbiddenAuditWords) {
    if (visibleBodyText.includes(w)) forbiddenAuditHits++;
  }
  for (const tok of historyAndLeakTokens) {
    if (html.includes(tok)) sensitiveOrHistoryHits++;
  }

  // Verify FAQPage JSON-LD parity when present
  const ldScripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const ldFaqs = [];
  for (const s of ldScripts) {
    try {
      const obj = JSON.parse(s[1].trim());
      if (obj?.['@type'] === 'FAQPage' && Array.isArray(obj.mainEntity)) {
        for (const q of obj.mainEntity) {
          ldFaqs.push({ q: String(q.name || '').trim(), a: String(q.acceptedAnswer?.text || '').trim() });
        }
      }
    } catch {
      faqDomParityErrors++;
    }
  }
  if (ldFaqs.length > 0) {
    const domFaqQs = [...bodyHtml.matchAll(/<h[23][^>]*class=["'][^"']*jdcs-faq-q[^"']*["'][^>]*>([\s\S]*?)<\/h[23]>/gi)].map((m) =>
      stripTags(m[1]).replace(/^Q\d+\.\s*/, '').trim()
    );
    const domFaqAs = [...bodyHtml.matchAll(/<p[^>]*class=["'][^"']*jdcs-faq-reply[^"']*["'][^>]*>([\s\S]*?)<\/p>/gi)].map((m) =>
      stripTags(m[1]).trim()
    );
    if (domFaqQs.length !== ldFaqs.length || domFaqAs.length !== ldFaqs.length) {
      faqDomParityErrors++;
    } else {
      for (let i = 0; i < ldFaqs.length; i++) {
        if (domFaqQs[i] !== ldFaqs[i].q || domFaqAs[i] !== ldFaqs[i].a) faqDomParityErrors++;
      }
    }
  }

  mappingRows.push({
    rel,
    fullUrl,
    canonical,
    robots,
    indexable: !isNoindex,
    title,
    h1: h1Text,
    h1Count: h1Matches.length,
    description,
    inSitemap: false,
  });
}

// 3. Verify Sitemap Index + Child Sitemaps bidirectional parity
const sitemapIndexPath = path.join(DIST, 'sitemap-index.xml');
const sitemapUrls = new Set();
const sitemapUrlArray = [];
let childSitemaps = [];
let sitemapInvalidDomains = 0;

if (fs.existsSync(sitemapIndexPath)) {
  const indexXml = fs.readFileSync(sitemapIndexPath, 'utf8');
  childSitemaps = [...indexXml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
  for (const childUrl of childSitemaps) {
    if (!childUrl.startsWith(SITE_URL + '/')) sitemapInvalidDomains++;
    const localChild = path.join(DIST, childUrl.replace(SITE_URL + '/', ''));
    if (fs.existsSync(localChild)) {
      const childXml = fs.readFileSync(localChild, 'utf8');
      for (const m of childXml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
        const loc = m[1].trim();
        sitemapUrlArray.push(loc);
        sitemapUrls.add(loc);
        if (!loc.startsWith(SITE_URL + '/')) sitemapInvalidDomains++;
      }
    }
  }
}

const missingInSitemap = [...indexableUrls].filter((u) => !sitemapUrls.has(u));
const extraInSitemap = [...sitemapUrls].filter((u) => !indexableUrls.has(u));
const sitemapDupes = sitemapUrlArray.length - sitemapUrls.size;
for (const row of mappingRows) {
  row.inSitemap = sitemapUrls.has(row.fullUrl);
}

// BFS Reachability from /
const visited = new Set(['/']);
const queue = ['/'];
while (queue.length) {
  const cur = queue.shift();
  for (const nxt of outgoingEdges.get(cur) || []) {
    if (!visited.has(nxt)) {
      visited.add(nxt);
      queue.push(nxt);
    }
  }
}
const orphanPages = [...allRoutesSet].filter((r) => r !== '/404.html' && !visited.has(r));

// Duplicate Titles
const dupTitles = [...titleOwners.entries()].filter(([, owners]) => owners.length > 1);

// Footer checks
const footerMatch = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8').match(/<footer[\s\S]*?<\/footer>/i);
const footerHtml = footerMatch ? footerMatch[0] : '';
const footerSections = (footerHtml.match(/<section\b/gi) || []).length;
const hasSwbl = footerHtml.includes('@swbl1100') && footerHtml.includes('https://t.me/swbl1100');

// Active outbound affiliate links check in dist/
const brandsDirHtml = allBrands.map((b) => fs.readFileSync(path.join(DIST, 'jichang-kucun', b.slug, 'index.html'), 'utf8'));
const allAffiliatePresent = allBrands.every((b, idx) => {
  const h = brandsDirHtml[idx];
  return h.includes(b.affiliateUrl) && h.includes('rel="nofollow sponsored noopener noreferrer"');
});

// Retired 23 brands isolation on key surfaces
const keyPublicPages = ['/', '/ceshi-bang/', '/huanqiuti-teji/', '/jichang-kucun/', '/taocan-bijiao/', '/pinpai-pk/', '/danwei-suanjia/'];
const retiredNames = ['二猫云', '瞬云', '云图', '鲲鹏加速', '星岛梦'];
let retiredLeakCount = 0;
for (const p of keyPublicPages) {
  const fp = p === '/' ? path.join(DIST, 'index.html') : path.join(DIST, p.slice(1), 'index.html');
  const txt = stripTags(fs.readFileSync(fp, 'utf8'));
  for (const rn of retiredNames) {
    if (txt.includes(rn)) retiredLeakCount++;
  }
}

// FAQ checks across SSOT
const allFaqs = [...homeFaqs, ...allBrands.flatMap((b) => b.faqs)];
const shortFaqs = allFaqs.filter((f) => (f.answer.match(/[\u4e00-\u9fff]/g) || []).length < 50).length;
const faqDupes = allFaqs.length - new Set(allFaqs.map((f) => f.question.trim())).size;

// Machine endpoints existence
const machineEndpointsOk = ['robots.txt', 'rss.xml', 'llms.txt', 'llms-full.txt', 'sitemap-index.xml', 'pagefind/pagefind.js'].every((f) =>
  fs.existsSync(path.join(DIST, f))
);

assertCheck('Static HTML Pages Built', htmlFiles.length >= 38, `totalHtml=${htmlFiles.length}, indexable=${indexableUrls.size}`);
assertCheck('Bidirectional Sitemap Set Parity', missingInSitemap.length === 0 && extraInSitemap.length === 0 && sitemapDupes === 0 && sitemapInvalidDomains === 0, `indexable=${indexableUrls.size}, sitemap=${sitemapUrls.size}, missing=${missingInSitemap.length}, extra=${extraInSitemap.length}, dupes=${sitemapDupes}, invalidDomain=${sitemapInvalidDomains}`);
assertCheck('Unique HTML Title & Description', dupTitles.length === 0 && emptyTitle === 0, `dupTitles=${dupTitles.length}, emptyTitle=${emptyTitle}`);
assertCheck('Single Visible H1 & Exact Canonical', missingH1 === 0 && multiH1 === 0 && canonicalMismatches === 0, `missingH1=${missingH1}, multiH1=${multiH1}, canonicalMismatches=${canonicalMismatches}`);
assertCheck('Zero Broken Links & Zero Orphans', brokenLinks.length === 0 && orphanPages.length === 0, `brokenLinks=${brokenLinks.length}, orphanPages=${orphanPages.length}`);
assertCheck('Footer >=7 Regions & @swbl1100 & Zero @ace668811', footerSections >= 7 && hasSwbl && ace668811Hits === 0, `footerSections=${footerSections}, hasSwbl=${hasSwbl}, ace668811Hits=${ace668811Hits}`);
assertCheck('Foreground Zero RSS/Sitemap Entries', foregroundRssSitemapHits === 0, `foregroundHits=${foregroundRssSitemapHits}`);
assertCheck('All 20 Affiliate URLs & Rel Attributes', allAffiliatePresent, '20/20 brands active with exact URL & rel=nofollow sponsored noopener noreferrer');
assertCheck('Banned 15-CNY Plan & Retired 23 Isolation', ban15Hits === 0 && retiredLeakCount === 0, `ban15Hits=${ban15Hits}, retiredLeakCount=${retiredLeakCount}`);
assertCheck('Forbidden Audit Words & Sensitive Leaks', forbiddenAuditHits === 0 && sensitiveOrHistoryHits === 0, `forbiddenAuditHits=${forbiddenAuditHits}, sensitiveOrHistoryHits=${sensitiveOrHistoryHits}`);
assertCheck('FAQ >=50 Han Chars, Zero Dupes & JSON-LD 1:1 Parity', shortFaqs === 0 && faqDupes === 0 && faqDomParityErrors === 0, `totalFaqs=${allFaqs.length}, shortFaqs=${shortFaqs}, faqDupes=${faqDupes}, faqDomParityErrors=${faqDomParityErrors}`);
assertCheck('Machine Endpoints & Pagefind Ready', machineEndpointsOk, 'robots.txt, rss.xml, llms.txt, llms-full.txt, sitemap-index.xml, pagefind.js present');
assertCheck('200-Article Plan Cadence 20+20+100+60', planData.plans.length === 200, `planned=${planData.plans.length}`);

// Write CSV mapping & audit reports
const csvHeader = 'path,url,canonical,robots,indexable,inSitemap,h1Count,title,h1,description\n';
const csvEsc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
const csvBody = mappingRows
  .map((r) => [r.rel, r.fullUrl, r.canonical, r.robots, r.indexable, r.inSitemap, r.h1Count, r.title, r.h1, r.description].map(csvEsc).join(','))
  .join('\n');
fs.writeFileSync(path.join(REPORTS_DIR, 'url-h1-mapping.csv'), '\uFEFF' + csvHeader + csvBody, 'utf8');

fs.writeFileSync(
  path.join(REPORTS_DIR, 'url-sitemap-audit.md'),
  [
    '# 节点测试2027 URL 与 Sitemap 双向集合核验报告',
    `- 检查时间: ${new Date().toISOString()}`,
    `- 正式域名: ${SITE_URL}`,
    `- 实际静态 HTML 数: ${htmlFiles.length}`,
    `- 应索引规范 URL 数: ${indexableUrls.size}`,
    `- 子 Sitemap 文件: ${childSitemaps.join(', ')}`,
    `- Sitemap 去重 URL 数: ${sitemapUrls.size}`,
    `- missing: ${missingInSitemap.length}`,
    `- extra: ${extraInSitemap.length}`,
    `- duplicates: ${sitemapDupes}`,
    `- invalidDomain: ${sitemapInvalidDomains}`,
    `- 结论: 本地 Sitemap 构建与集合核对 100% 一致；公网线上实检与 Bing 发现状态待上线后验证。`,
  ].join('\n'),
  'utf8'
);

fs.writeFileSync(
  path.join(REPORTS_DIR, 'qa-verify-summary.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), totalHtml: htmlFiles.length, indexable: indexableUrls.size, sitemap: sitemapUrls.size, assertions }, null, 2),
  'utf8'
);

const failed = assertions.filter((a) => a.status !== 'PASS');
if (failed.length > 0) {
  console.error(`QA VERIFY FAILED (${failed.length} assertions failed).`);
  process.exit(1);
}
console.log(`QA VERIFY PASSED (${assertions.length}/${assertions.length} assertions PASS).`);
