import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CORPUS_ROOT = 'D:\\公司赞助';
const TARGET_NAME = 'jiedianceshi2027.homes';
const DIST = path.join(ROOT, 'dist');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

function jaccard(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter++;
  return inter / (sa.size + sb.size - inter);
}

function extractTagBigrams(html) {
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const region = mainMatch ? mainMatch[0] : html;
  const tags = [...region.matchAll(/<\/?([a-z0-9]+)/gi)].map((m) => m[1].toLowerCase());
  const grams = new Set();
  for (let i = 0; i < tags.length - 3; i++) {
    grams.add(`${tags[i]}>${tags[i + 1]}>${tags[i + 2]}>${tags[i + 3]}`);
  }
  return grams;
}

function extractFingerprint(distDir) {
  const indexPath = path.join(distDir, 'index.html');
  const html = fs.readFileSync(indexPath, 'utf8');
  const classes = new Set();
  for (const m of html.matchAll(/class=["']([^"']+)["']/gi)) {
    for (const c of m[1].split(/\s+/)) {
      if (c && !/^(flex|grid|gap-|p-|px-|py-|m-|mt-|mb-|text-|bg-|border-|rounded|w-|h-|max-w|min-|items-|justify-|hidden|block|inline)/.test(c)) {
        classes.add(c);
      }
    }
  }
  const routes = new Set();
  for (const e of fs.readdirSync(distDir, { withFileTypes: true })) {
    if (e.isDirectory() && e.name !== '_astro' && e.name !== 'pagefind') routes.add(e.name);
  }
  const cssDir = path.join(distDir, '_astro');
  const colorTokens = new Set();
  const tokenPrefixes = new Set();
  if (fs.existsSync(cssDir)) {
    for (const f of fs.readdirSync(cssDir).filter((x) => x.endsWith('.css')).slice(0, 6)) {
      const css = fs.readFileSync(path.join(cssDir, f), 'utf8');
      for (const m of css.matchAll(/--([a-z0-9-]+):\s*#[0-9a-f]{3,8}/gi)) {
        colorTokens.add(`--${m[1].toLowerCase()}:${m[0].split(':')[1].trim().toLowerCase()}`);
        const prefix = m[1].split('-')[0];
        if (prefix) tokenPrefixes.add(prefix.toLowerCase());
      }
    }
  }
  const domSkeleton = extractTagBigrams(html);
  return { classes, routes, colorTokens, tokenPrefixes, domSkeleton };
}

const ourFp = extractFingerprint(DIST);
const corpusDirs = fs
  .readdirSync(CORPUS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== TARGET_NAME && fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist')))
  .map((d) => d.name)
  .sort();

let maxCombinedSim = 0;
let maxSite = '';
const perSite = [];

for (const site of corpusDirs) {
  const fp = extractFingerprint(path.join(CORPUS_ROOT, site, 'dist'));
  const classSim = jaccard(ourFp.classes, fp.classes);
  const routeSim = jaccard(ourFp.routes, fp.routes);
  const colorSim = jaccard(ourFp.colorTokens, fp.colorTokens);
  const prefixSim = jaccard(ourFp.tokenPrefixes, fp.tokenPrefixes);
  const domSim = jaccard(ourFp.domSkeleton, fp.domSkeleton);
  // Weighted structural/visual fingerprint score
  const combined = (classSim * 0.35 + routeSim * 0.25 + colorSim * 0.20 + prefixSim * 0.10 + domSim * 0.10) * 100;
  perSite.push({
    site,
    combinedPct: Number(combined.toFixed(2)),
    classSimPct: Number((classSim * 100).toFixed(2)),
    routeSimPct: Number((routeSim * 100).toFixed(2)),
    colorSimPct: Number((colorSim * 100).toFixed(2)),
    prefixSimPct: Number((prefixSim * 100).toFixed(2)),
    domSkeletonSimPct: Number((domSim * 100).toFixed(2)),
  });
  if (combined > maxCombinedSim) {
    maxCombinedSim = combined;
    maxSite = site;
  }
}

perSite.sort((a, b) => b.combinedPct - a.combinedPct);

fs.writeFileSync(
  path.join(REPORTS_DIR, 'task01-template-diff-report.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      historicalSitesCount: corpusDirs.length,
      ourFingerprintSummary: {
        classes: ourFp.classes.size,
        topLevelRoutes: ourFp.routes.size,
        colorTokens: ourFp.colorTokens.size,
        tokenPrefixes: [...ourFp.tokenPrefixes],
        domSkeleton4Grams: ourFp.domSkeleton.size,
      },
      maxCombinedSimilarityPct: Number(maxCombinedSim.toFixed(2)),
      closestSite: maxSite,
      perSiteComparison: perSite,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`--- 33-SITE TEMPLATE & VISUAL FINGERPRINT REPORT ---`);
console.log(`Historical sites compared: ${corpusDirs.length}`);
console.log(`Our classes=${ourFp.classes.size}, routes=${ourFp.routes.size}, colorTokens=${ourFp.colorTokens.size}, dom4Grams=${ourFp.domSkeleton.size}`);
console.log(`Max combined fingerprint similarity: ${maxCombinedSim.toFixed(2)}% (vs ${maxSite})`);
console.log('Top 5 closest sites:', JSON.stringify(perSite.slice(0, 5)));

if (corpusDirs.length !== 33 || maxCombinedSim > 5) {
  console.error('TEMPLATE INDEPENDENCE GATE FAILED (>5.00%)');
  process.exit(1);
}
console.log('TEMPLATE INDEPENDENCE GATE PASSED (<=5.00%)');
