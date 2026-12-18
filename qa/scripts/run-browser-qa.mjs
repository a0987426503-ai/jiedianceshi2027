import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const CSS_PATH = path.join(ROOT, 'src', 'styles', 'global.css');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
const SHOTS_DIR = path.join(ROOT, 'qa', 'artifacts', 'screenshots');
fs.mkdirSync(REPORTS_DIR, { recursive: true });
fs.mkdirSync(SHOTS_DIR, { recursive: true });

// Assert no global overflow-x: hidden mask on html/body
const globalCss = fs.readFileSync(CSS_PATH, 'utf8');
if (/(?:html|body)\s*\{[^}]*overflow-x\s*:\s*hidden/i.test(globalCss)) {
  console.error('[FAIL] Prohibited overflow-x: hidden on html/body in global.css');
  process.exit(1);
}

function parseHeadersFile() {
  const raw = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
  const globalHeaders = {};
  let inGlobal = false;
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (t === '/*') { inGlobal = true; continue; }
    if (t.startsWith('/') && t !== '/*') { inGlobal = false; continue; }
    if (inGlobal && line.includes(':')) {
      const idx = line.indexOf(':');
      globalHeaders[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return globalHeaders;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.pf_meta': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const globalHeaders = parseHeadersFile();
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  } else if (!fs.existsSync(filePath)) {
    const asDir = path.join(filePath, 'index.html');
    if (fs.existsSync(asDir)) filePath = asDir;
    else {
      res.writeHead(404, { ...globalHeaders, 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(path.join(DIST, '404.html')));
      return;
    }
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { ...globalHeaders, 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if (!fs.existsSync(chromePath)) {
  console.error('Chrome not found:', chromePath);
  process.exit(1);
}

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

// Collect all built HTML routes dynamically
function collectRoutes(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '_astro' || e.name === 'pagefind') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collectRoutes(p, out);
    else if (e.isFile() && e.name.endsWith('.html')) {
      const rel = path.relative(DIST, p).replace(/\\/g, '/');
      if (rel === 'index.html') out.push('/');
      else if (rel === '404.html') out.push('/404.html');
      else if (rel.endsWith('/index.html')) out.push('/' + rel.slice(0, -'index.html'.length));
    }
  }
  return out;
}

const allRoutes = collectRoutes(DIST).sort();
const viewports8 = [
  { name: 'w320', width: 320, height: 640 },
  { name: 'w375', width: 375, height: 812 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w430', width: 430, height: 932 },
  { name: 'w768', width: 768, height: 1024 },
  { name: 'w1024', width: 1024, height: 768 },
  { name: 'w1440', width: 1440, height: 900 },
  { name: 'w1920', width: 1920, height: 1080 },
];

// Representative 14 page classes tested across all 8 viewports = 112 matrix combinations
const matrixRoutes = [
  '/',
  '/ceshi-bang/',
  '/huanqiuti-teji/',
  '/jichang-kucun/',
  '/jichang-kucun/huanqiuti/',
  '/jichang-kucun/guangnianti/',
  '/taocan-bijiao/',
  '/pinpai-pk/',
  '/danwei-suanjia/',
  '/ceshi-fangfa/',
  '/xieyi-shiyanshi/',
  '/baike-wenda/',
  '/quanzhan-jiansuo/',
  '/zhanne-guanyu/',
];

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const failures = [];
const consoleErrors = [];
const pageErrors = [];
const cspViolations = [];

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push({ url: page.url(), text: msg.text() });
});
page.on('pageerror', (err) => pageErrors.push({ url: page.url(), text: err.message }));
await page.addInitScript(() => {
  window.__cspViolations = [];
  document.addEventListener('securitypolicyviolation', (e) => {
    window.__cspViolations.push(`${e.violatedDirective}:${e.blockedURI}`);
  });
});

// 1. All routes sweep at desktop 1440 + mobile 390 + narrow 320
for (const vp of [{ name: 'w1440', width: 1440, height: 900 }, { name: 'w390', width: 390, height: 844 }, { name: 'w320', width: 320, height: 640 }]) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const route of allRoutes) {
    await page.goto(`${baseUrl}${route}`, { waitUntil: 'load' });
    const metrics = await page.evaluate(() => {
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      const h1s = Array.from(document.querySelectorAll('h1'));
      const h1Visible = h1s.filter((el) => {
        const st = getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && el.offsetWidth > 0 && el.offsetHeight > 0 && (el.textContent || '').trim().length > 0;
      });
      const footerTxt = document.querySelector('footer')?.innerText || '';
      const headerTxt = document.querySelector('header')?.innerText || '';
      return {
        overflow: sw - cw,
        h1Count: h1s.length,
        h1VisibleCount: h1Visible.length,
        footerHasRssOrSitemap: /\b(?:RSS|Sitemap)\b|网站地图|站点地图/i.test(footerTxt + headerTxt),
        violations: window.__cspViolations || [],
      };
    });
    if (metrics.overflow > 0) failures.push({ type: 'overflow', vp: vp.name, route, overflow: metrics.overflow });
    if (metrics.h1Count !== 1 || metrics.h1VisibleCount !== 1) failures.push({ type: 'h1', vp: vp.name, route, h1: metrics });
    if (metrics.footerHasRssOrSitemap) failures.push({ type: 'fg_rss_sitemap', vp: vp.name, route });
    if (metrics.violations.length > 0) cspViolations.push({ vp: vp.name, route, violations: metrics.violations });
  }
}

// 2. 14x8 = 112 Responsive Viewport Matrix check
for (const vp of viewports8) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const route of matrixRoutes) {
    await page.goto(`${baseUrl}${route}`, { waitUntil: 'load' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) failures.push({ type: 'matrix_overflow', vp: vp.name, route, overflow });
  }
}

// 3. Interactive Functional Tests under strict _headers CSP
await page.setViewportSize({ width: 1440, height: 900 });

// 3a. Pagefind WebAssembly search test
await page.goto(`${baseUrl}/quanzhan-jiansuo/`, { waitUntil: 'load' });
await page.fill('#pagefind-query', '环球梯');
await page.click('#pagefind-search-form button[type="submit"]');
await page.waitForFunction(() => document.querySelectorAll('#pagefind-results article').length >= 1, { timeout: 10000 });
const searchResCount = await page.locator('#pagefind-results article').count();
if (searchResCount < 1) failures.push({ type: 'pagefind', detail: 'Zero results returned for 环球梯' });

// 3b. Calculator test
await page.goto(`${baseUrl}/danwei-suanjia/`, { waitUntil: 'load' });
await page.fill('#calc-mult', '2');
await page.dispatchEvent('#calc-mult', 'input');
const effGb = await page.textContent('#out-effective-gb');
if (!effGb || !effGb.includes('55.0')) failures.push({ type: 'calculator', detail: `Expected 55.0 GB, got ${effGb}` });

// 3c. 1v1 Compare test (including corrected active brand 光年梯)
await page.goto(`${baseUrl}/pinpai-pk/`, { waitUntil: 'load' });
await page.selectOption('#compare-brand-b', 'guangnianti');
const pkTitleB = await page.textContent('#th-brand-b');
const pkLinkB = await page.getAttribute('#cell-link-b a[target="_blank"]', 'href');
if (!pkTitleB?.includes('光年梯') || pkLinkB !== 'https://gnt001.gntvipaff.cc/#/?code=PQhPFDhO') {
  failures.push({ type: 'compare', detail: `Expected 光年梯 active link, got ${pkTitleB} / ${pkLinkB}` });
}

// 3d. Coupon Copy Button test
await page.goto(`${baseUrl}/huanqiuti-teji/`, { waitUntil: 'load' });
await page.locator('[data-copy-text="HQ66"]').first().click();
await page.waitForFunction(() => {
  const txt = document.querySelector('[data-copy-text="HQ66"]')?.textContent || '';
  return txt.includes('已复制') || txt.includes('请手动复制');
}, { timeout: 5000 }).catch(() => {});
const copyTextAfter = await page.locator('[data-copy-text="HQ66"]').first().textContent();
if (!copyTextAfter || (!copyTextAfter.includes('已复制') && !copyTextAfter.includes('请手动复制'))) {
  failures.push({ type: 'copy_btn', detail: `Unexpected copy label: ${copyTextAfter}` });
}

// 3e. Mobile Nav Drawer test
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
await page.click('#jdcs-menu-toggle');
const drawerOpen = await page.getAttribute('#jdcs-mobile-drawer', 'data-open');
if (drawerOpen !== 'true') failures.push({ type: 'mobile_nav', detail: 'Mobile drawer did not open' });
await page.click('#jdcs-menu-toggle');

// 4. Representative Desktop & Mobile Screenshots (9 page types x 2 viewports = 18 shots)
const shotTargets = [
  { slug: '01-home', path: '/' },
  { slug: '02-rankings', path: '/ceshi-bang/' },
  { slug: '03-huanqiuti', path: '/huanqiuti-teji/' },
  { slug: '04-brand-shanyue', path: '/jichang-kucun/shanyue/' },
  { slug: '05-plans-compare', path: '/taocan-bijiao/' },
  { slug: '06-pk-workbench', path: '/pinpai-pk/' },
  { slug: '07-calculator', path: '/danwei-suanjia/' },
  { slug: '08-search', path: '/quanzhan-jiansuo/?q=HQ66' },
  { slug: '09-faq-hub', path: '/baike-wenda/' },
];

for (const st of shotTargets) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}${st.path}`, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(SHOTS_DIR, `${st.slug}-desktop.png`), fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}${st.path}`, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(SHOTS_DIR, `${st.slug}-mobile.png`), fullPage: false });
}

await browser.close();
server.close();

const summary = {
  generatedAt: new Date().toISOString(),
  allRoutesTested: allRoutes.length,
  matrixCombinations: viewports8.length * matrixRoutes.length,
  screenshotsCaptured: shotTargets.length * 2,
  consoleErrorsCount: consoleErrors.length,
  pageErrorsCount: pageErrors.length,
  cspViolationsCount: cspViolations.length,
  failuresCount: failures.length,
  pagefindSearchResultsForHuanqiuti: searchResCount,
  failures,
  consoleErrors,
  pageErrors,
  cspViolations,
};

fs.writeFileSync(path.join(REPORTS_DIR, 'browser-qa-summary.json'), JSON.stringify(summary, null, 2), 'utf8');
console.log('--- BROWSER & CSP MULTI-VIEWPORT QA REPORT ---');
console.log(JSON.stringify({
  allRoutesTested: summary.allRoutesTested,
  matrixCombinations: summary.matrixCombinations,
  screenshotsCaptured: summary.screenshotsCaptured,
  pagefindResults: summary.pagefindSearchResultsForHuanqiuti,
  consoleErrors: summary.consoleErrorsCount,
  pageErrors: summary.pageErrorsCount,
  cspViolations: summary.cspViolationsCount,
  failures: summary.failuresCount,
}, null, 2));

if (failures.length || consoleErrors.length || pageErrors.length || cspViolations.length) {
  console.error('BROWSER QA FAILED');
  process.exit(1);
}
console.log('BROWSER QA PASSED');
