import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CORPUS_ROOT = 'D:\\公司赞助';
const TARGET_NAME = 'jiedianceshi2027.homes';
const DIST = path.join(ROOT, 'dist');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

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
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter++;
  return (2 * inter) / (sa.size + sb.size);
}

function get8Grams(text, excludeFacts = false, extraFactTokens = []) {
  let clean = text;
  if (excludeFacts) {
    clean = clean
      .replace(/https?:\/\/[^\s"'<>]+/gi, '§')
      .replace(/(环球梯|大佬云|云界线|神行加速|榴莲云|闪电鼠|闪跃|极连云|光速云|光年梯|梯子云|可信云|浪网|暮光加速|快狸|边缘节点|飞V|速界|隐形人|灵动云)/g, '§')
      .replace(/(j5VBUvw0|HQ66|iDcKeUkn|sds88|Iz1GlCVa|dly88|6Y9vSMcc|yjx888|MsZP3u7G|ll88|6tQ7zHUc|sx0077|bXTk7wDp|shanyue|jwCMOvQO|JLY888|E0h6nk90|AMM|PQhPFDhO|GNT80|Sp0UiVhB|sFKkfEYs|kxy80|eX0eW9FH|JSEqkYiV|e0cAmK7F|kl888|mLLL6h6F|xk808|gpjPGyNB|kcoensXG|sujie888|eoNgb3g7|RpGCuoDH|swbl1100)/g, '§')
      .replace(/(Clash Verge Rev|Clash Meta|Clash for Windows|Quantumult X|Shadowrocket|sing-box|OpenClash|Mihomo|FlClash|Clash Mi|v2rayNG|v2rayN|Hiddify|Karing|Stash|Surge|OpenWrt|VLESS|Trojan|Hysteria 2|Hysteria2|Shadowsocks|IEPL|IPLC|BGP|nofollow sponsored noopener noreferrer|含推广链接，通过链接注册可能为本站带来佣金)/gi, '§');

    for (const token of extraFactTokens) {
      if (token && token.length >= 3) clean = clean.split(token).join('§');
    }
    clean = clean.replace(/(?:¥\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:元|GB|TB)(?:\/月|\/年)?)/gi, '§');
  }

  const segments = clean.split('§');
  const grams = [];
  for (const seg of segments) {
    const normalized = seg.replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
    for (let i = 0; i <= normalized.length - 8; i++) grams.push(normalized.slice(i, i + 8));
  }
  return grams;
}

const allDirs = fs.readdirSync(CORPUS_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== TARGET_NAME);
const corpusDirs = allDirs.filter((d) => fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist'))).map((d) => d.name).sort();
const unreadableDirs = allDirs.filter((d) => !fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist'))).map((d) => d.name).sort();

const corpusTitles = [];
const corpusFaqQuestions = new Set();
const corpusParagraphs = new Set();
const corpus8Grams = new Map(); // 8-gram -> Set index bitarray (bigint)

for (let idx = 0; idx < corpusDirs.length; idx++) {
  const site = corpusDirs[idx];
  const bit = 1n << BigInt(idx);
  const files = walkHtml(path.join(CORPUS_ROOT, site, 'dist'));
  for (const f of files) {
    const html = fs.readFileSync(f, 'utf8');
    const tMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    corpusTitles.push({ site, title: tMatch ? cleanText(tMatch[1]) : '', h1: h1Match ? cleanText(h1Match[1]) : '' });

    const lds = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const s of lds) {
      try {
        const obj = JSON.parse(s.replace(/<script[^>]*>|<\/script>/gi, '').trim());
        const stack = Array.isArray(obj) ? [...obj] : [obj];
        while (stack.length) {
          const cur = stack.pop();
          if (!cur || typeof cur !== 'object') continue;
          if (cur['@graph']) stack.push(...cur['@graph']);
          if (cur['@type'] === 'FAQPage' && Array.isArray(cur.mainEntity)) {
            for (const q of cur.mainEntity) if (q?.name) corpusFaqQuestions.add(cleanText(String(q.name)));
          }
        }
      } catch {}
    }

    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[0] : html;
    for (const m of mainHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
      const pTxt = cleanText(m[1]);
      if (pTxt.length >= 45 && !pTxt.includes('含推广链接')) corpusParagraphs.add(pTxt);
    }
    const bodyText = cleanText(mainHtml);
    for (const g of get8Grams(bodyText, false)) {
      corpus8Grams.set(g, (corpus8Grams.get(g) || 0n) | bit);
    }
  }
}

const planData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8'));
const brandsData = [
  ...JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands,
  ...JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands,
];
const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));

const histTitleSet = new Set(corpusTitles.flatMap((x) => [x.title, x.h1]).filter(Boolean));
let exactTitleHits = 0;
let highSimTitleHits = 0;
let maxPlanSim = 0;
for (const p of planData.plans) {
  if (histTitleSet.has(p.title)) exactTitleHits++;
  let best = 0;
  for (const h of corpusTitles) {
    const s = Math.max(dice(p.title, h.title), dice(p.title, h.h1));
    if (s > best) best = s;
  }
  if (best > maxPlanSim) maxPlanSim = best;
  if (best >= 0.55) highSimTitleHits++;
}

const extraFactTokens = [
  ...brandsData.flatMap((b) => b.plans.map((p) => p.name)),
  ...brandsData.map((b) => { try { return new URL(b.affiliateUrl).hostname; } catch { return ''; } }),
  ...brandsData.map((b) => { try { return b.officialUrl ? new URL(b.officialUrl).hostname : ''; } catch { return ''; } }),
].filter(Boolean);

const ourFiles = walkHtml(DIST).filter((f) => {
  const rel = path.relative(DIST, f).replace(/\\/g, '/');
  return !rel.startsWith('quanzhan-jiansuo/') && rel !== '404.html';
});

let totalRaw = 0;
let hitRaw = 0;
let totalSub = 0;
let hitSub = 0;
let exactParagraphHits = 0;
const pageMetrics = [];

for (const f of ourFiles) {
  const rel = '/' + path.relative(DIST, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const mainHtml = mainMatch ? mainMatch[0] : html;
  const text = cleanText(mainHtml);

  for (const m of mainHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const pTxt = cleanText(m[1]);
    if (pTxt.length >= 45 && corpusParagraphs.has(pTxt)) exactParagraphHits++;
  }

  const rawGrams = get8Grams(text, false);
  const rawMatches = rawGrams.filter((g) => corpus8Grams.has(g)).length;
  totalRaw += rawGrams.length;
  hitRaw += rawMatches;

  const subGrams = get8Grams(text, true, extraFactTokens);
  const siteCounts = new Array(corpusDirs.length).fill(0);
  let subMatches = 0;
  for (const g of subGrams) {
    const mask = corpus8Grams.get(g);
    if (mask) {
      subMatches++;
      for (let i = 0; i < corpusDirs.length; i++) {
        if ((mask & (1n << BigInt(i))) !== 0n) siteCounts[i]++;
      }
    }
  }
  totalSub += subGrams.length;
  hitSub += subMatches;

  let topIdx = 0;
  let topCnt = 0;
  for (let i = 0; i < siteCounts.length; i++) {
    if (siteCounts[i] > topCnt) {
      topCnt = siteCounts[i];
      topIdx = i;
    }
  }

  const rawPct = rawGrams.length ? (rawMatches / rawGrams.length) * 100 : 0;
  const subPct = subGrams.length ? (subMatches / subGrams.length) * 100 : 0;
  pageMetrics.push({
    rel,
    rawPct: Number(rawPct.toFixed(2)),
    subPct: Number(subPct.toFixed(2)),
    topSite: corpusDirs[topIdx],
    topSitePct: subGrams.length ? Number(((topCnt / subGrams.length) * 100).toFixed(2)) : 0,
    charLen: text.length,
  });
}

const allOurFaqs = [...homeFaqs, ...brandsData.flatMap((b) => b.faqs)];
const faqCollisions = allOurFaqs.filter((f) => corpusFaqQuestions.has(f.question.trim()));

const siteRawPct = totalRaw ? (hitRaw / totalRaw) * 100 : 0;
const siteSubPct = totalSub ? (hitSub / totalSub) * 100 : 0;
const over5 = pageMetrics.filter((p) => p.subPct > 5);
const sortedPages = [...pageMetrics].sort((a, b) => b.subPct - a.subPct);

const report = {
  generatedAt: new Date().toISOString(),
  corpus: {
    includedBuiltSitesCount: corpusDirs.length,
    includedBuiltSites: corpusDirs,
    excludedNoDistDirs: unreadableDirs,
    historicalTitlesCount: corpusTitles.length,
    uniqueHistoricalFaqs: corpusFaqQuestions.size,
    corpus8GramsCount: corpus8Grams.size,
  },
  siteWide: {
    pagesChecked: ourFiles.length,
    raw8GramOverlapPct: Number(siteRawPct.toFixed(2)),
    substantive8GramOverlapPct: Number(siteSubPct.toFixed(2)),
    pagesOver5Pct: over5.length,
    exactParagraphCollisions: exactParagraphHits,
    top10ClosestPages: sortedPages.slice(0, 10),
  },
  planned200Titles: {
    exactCollisions: exactTitleHits,
    highSimGe055: highSimTitleHits,
    maxDice: Number(maxPlanSim.toFixed(4)),
  },
  faqs210Check: {
    checked: allOurFaqs.length,
    historicalExactQuestionCollisions: faqCollisions.length,
  },
  pageMetrics: sortedPages,
};

const jsonReportPath = path.join(REPORTS_DIR, 'task01-originality-report.json');
fs.writeFileSync(jsonReportPath, JSON.stringify(report, null, 2), 'utf8');

console.log(`--- 33-SITE ORIGINALITY BASELINE REPORT (TASK 01) ---`);
console.log(`Corpus: ${corpusDirs.length} built sites (${unreadableDirs.length} dirs without dist excluded), ${corpusTitles.length} titles/H1s, ${corpusFaqQuestions.size} FAQs`);
console.log(`Site-wide (${ourFiles.length} pages): raw8Gram=${siteRawPct.toFixed(2)}%, substantive8Gram=${siteSubPct.toFixed(2)}%, pagesOver5Pct=${over5.length}, exactParagraphHits=${exactParagraphHits}`);
console.log(`Top closest page: ${sortedPages[0]?.rel} (sub=${sortedPages[0]?.subPct}%, raw=${sortedPages[0]?.rawPct}%, topSite=${sortedPages[0]?.topSite})`);
console.log(`200 Planned Titles: exact=${exactTitleHits}, highSim(>=0.55)=${highSimTitleHits}, maxDice=${maxPlanSim.toFixed(4)}`);
console.log(`210 FAQs vs historical: collisions=${faqCollisions.length}`);

if (
  corpusDirs.length !== 33 ||
  siteSubPct > 5 ||
  over5.length > 0 ||
  exactTitleHits > 0 ||
  highSimTitleHits > 0 ||
  faqCollisions.length > 0 ||
  exactParagraphHits > 0
) {
  console.error('33-SITE ORIGINALITY GATE FAILED');
  process.exit(1);
}
console.log('33-SITE ORIGINALITY GATE PASSED');
