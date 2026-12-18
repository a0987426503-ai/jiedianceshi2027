import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const CORPUS_ROOT = 'D:\\公司赞助';

function argVal(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const targetShardArg = argVal('--shard', '');
const targetFolderArg = argVal('--folder', 'task02-04');
const minBodyHan = Number(argVal('--min-body', '1450'));
const minFaqHan = Number(argVal('--min-faq', '55'));

function hanCount(s) {
  return (String(s || '').match(/[\u4e00-\u9fff]/g) || []).length;
}

function bigrams(s) {
  const c = String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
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

function stripTags(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function get8Grams(text, excludeFacts = false) {
  let clean = text;
  if (excludeFacts) {
    clean = clean
      .replace(/https?:\/\/[^\s"'<>]+/gi, '§')
      .replace(/(环球梯|大佬云|云界线|神行加速|榴莲云|闪电鼠|闪跃|极连云|光速云|光年梯|梯子云|可信云|浪网|暮光加速|快狸|边缘节点|飞V|速界|隐形人|灵动云)/g, '§')
      .replace(/(j5VBUvw0|HQ66|iDcKeUkn|sds88|Iz1GlCVa|dly88|6Y9vSMcc|yjx888|MsZP3u7G|ll88|6tQ7zHUc|sx0077|bXTk7wDp|shanyue|jwCMOvQO|JLY888|E0h6nk90|AMM|PQhPFDhO|GNT80|Sp0UiVhB|sFKkfEYs|kxy80|eX0eW9FH|JSEqkYiV|e0cAmK7F|kl888|mLLL6h6F|xk808|gpjPGyNB|kcoensXG|sujie888|eoNgb3g7|RpGCuoDH|swbl1100)/g, '§')
      .replace(/(Clash Verge Rev|Clash Meta|Clash for Windows|Quantumult X|Shadowrocket|sing-box|OpenClash|Mihomo|FlClash|Clash Mi|v2rayNG|v2rayN|Hiddify|Karing|Stash|Surge|OpenWrt|VLESS|Trojan|Hysteria 2|Hysteria2|Shadowsocks|IEPL|IPLC|BGP)/gi, '§')
      .replace(/(?:¥\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:元|GB|TB)(?:\/月|\/年)?)/gi, '§');
  }
  const out = [];
  for (const seg of clean.split('§')) {
    const n = seg.replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
    for (let i = 0; i <= n.length - 8; i++) out.push(n.slice(i, i + 8));
  }
  return out;
}

function loadTsArticles(absPath) {
  const src = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', transpiled);
  fn(mod.exports, mod);
  for (const val of Object.values(mod.exports)) {
    if (Array.isArray(val)) return val;
  }
  return [];
}

const planMap = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/articles-plan.json'), 'utf8')).plans.map((p) => [p.id, p]));
const homeFaqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/home-faqs.json'), 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part1.json'), 'utf8')).brands;
const b2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/brands-part2.json'), 'utf8')).brands;
const baseFaqs = [...homeFaqs, ...b1.flatMap((b) => b.faqs), ...b2.flatMap((b) => b.faqs)];

const existingFolders = ['task02-01', 'task02-02', 'task02-03', 'task02-04'];
const allLoaded = [];
for (const folder of existingFolders) {
  const dir = path.join(ROOT, 'src/data/articles', folder);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith('.ts')) continue;
    const abs = path.join(dir, f);
    for (const a of loadTsArticles(abs)) allLoaded.push({ file: `${folder}/${f}`, article: a });
  }
}

const targetFiles = targetShardArg
  ? [targetShardArg.replace(/\\/g, '/')]
  : allLoaded.filter((x) => x.file.startsWith(`${targetFolderArg}/`)).map((x) => x.file);
const targetSet = new Set(targetFiles);
const targetArticles = allLoaded.filter((x) => targetSet.has(x.file) || (targetShardArg && path.resolve(ROOT, targetShardArg) === path.resolve(ROOT, 'src/data/articles', x.file)));

if (targetArticles.length === 0) {
  console.error('No articles loaded for target:', targetShardArg || targetFolderArg);
  process.exit(1);
}

const forbiddenWords = [
  '待核实', '尚未核实', '资料缺失', '证据不足', '未知', '不确定', '尚未确认', '信息不完整', '无法确认', '待验证', '内部审核中',
  '最高指令', '母版', '第十二部分', 'ace668811', '15元', '15 元', '127.0.0.1', 'localhost',
  '二猫云', '瞬云', '云图', '鲲鹏加速', '星岛梦', '网站地图', '站点地图',
  '实测延迟', '实测下载', '实测速度', '跑分截图', '100%解锁', '永久解锁Netflix',
  '实测', '亲测', '详测', '测得', '实盘', '跑分',
];

// Build 33-site 8-gram union + historical FAQ question set
const histSites = fs
  .readdirSync(CORPUS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'jiedianceshi2027.homes' && fs.existsSync(path.join(CORPUS_ROOT, d.name, 'dist')))
  .map((d) => d.name);

const histGramSet = new Set();
const histFaqSet = new Set();
function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'pagefind' || e.name === '_astro') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.isFile() && e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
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

const errors = [];
const priorArticles = allLoaded.filter((x) => !targetSet.has(x.file) && !(targetShardArg && path.resolve(ROOT, targetShardArg) === path.resolve(ROOT, 'src/data/articles', x.file)));
const allKnownFaqs = [
  ...baseFaqs.map((f) => ({ src: 'base', q: f.question.trim(), a: f.answer.trim() })),
  ...priorArticles.flatMap((x) => x.article.faqs.map((f) => ({ src: `art-${x.article.id}`, q: f.question.trim(), a: f.answer.trim() }))),
];
const seenQuestions = new Set(allKnownFaqs.map((f) => f.q));

for (const { file, article: a } of targetArticles) {
  const plan = planMap.get(a.id);
  if (!plan) {
    errors.push(`[${file}#${a.id}] missing from articles-plan.json`);
    continue;
  }
  for (const k of ['batch', 'pillar', 'slug', 'targetUrl', 'title', 'primaryKeyword']) {
    if (a[k] !== plan[k]) errors.push(`[#${a.id}] field mismatch ${k}: got "${a[k]}" vs "${plan[k]}"`);
  }
  if (JSON.stringify(a.relatedBrands) !== JSON.stringify(plan.relatedBrands)) {
    errors.push(`[#${a.id}] relatedBrands mismatch: got ${JSON.stringify(a.relatedBrands)} vs ${JSON.stringify(plan.relatedBrands)}`);
  }
  if (!a.description || a.description.length < 40) errors.push(`[#${a.id}] short description (${a.description?.length || 0})`);
  if (!a.answerFirst || a.answerFirst.length < 50) errors.push(`[#${a.id}] short answerFirst`);
  if (!Array.isArray(a.sections) || a.sections.length < 3) errors.push(`[#${a.id}] sections < 3`);

  const bodyParts = [
    a.title,
    a.answerFirst,
    ...(a.sections || []).flatMap((s) => [s.heading, ...(s.paragraphs || []), ...(s.table ? [...s.table.headers, ...s.table.rows.flat()] : [])]),
  ];
  const faqParts = (a.faqs || []).flatMap((f) => [f.question, f.answer]);
  const fullText = [...bodyParts, ...faqParts].join('\n');
  const bodyHan = hanCount(bodyParts.join('\n'));
  if (bodyHan < minBodyHan) errors.push(`[#${a.id}] bodyHan=${bodyHan} < ${minBodyHan}`);

  for (const fw of forbiddenWords) {
    if (fullText.includes(fw)) errors.push(`[#${a.id}] forbidden hit: ${fw}`);
  }
  if (/\*\*[^*\n]+\*\*/.test(fullText) || /`[^`\n]+`/.test(fullText) || /\[[^\]\n]+\]\(\/[^)\n]+\)/.test(fullText) || /\$[^$\n]+\$/.test(fullText)) {
    errors.push(`[#${a.id}] unrendered Markdown or LaTeX delimiter detected`);
  }
  if (/\b(?:RSS|Sitemap)\b|网站地图|站点地图/i.test(fullText)) {
    errors.push(`[#${a.id}] forbidden RSS/Sitemap reference detected`);
  }

  // 8-gram estimate
  const subGrams = get8Grams(fullText, true);
  let matched = 0;
  for (const g of subGrams) if (histGramSet.has(g)) matched++;
  const subPct = subGrams.length ? (matched / subGrams.length) * 100 : 0;
  if (subPct > 3.8) errors.push(`[#${a.id}] estimated 8-gram subPct=${subPct.toFixed(2)}% (> 3.80% preflight threshold)`);

  // FAQs
  if (!Array.isArray(a.faqs) || a.faqs.length !== 10) errors.push(`[#${a.id}] faqs count=${a.faqs?.length} != 10`);
  for (let i = 0; i < (a.faqs || []).length; i++) {
    const f = a.faqs[i];
    const q = f.question.trim();
    const ans = f.answer.trim();
    const ah = hanCount(ans);
    if (q.length < 8) errors.push(`[#${a.id} Q${i + 1}] question too short`);
    if (ah < minFaqHan) errors.push(`[#${a.id} Q${i + 1}] answer han=${ah} < ${minFaqHan}`);
    if (q.includes('->') || ans.includes('->')) errors.push(`[#${a.id} Q${i + 1}] ASCII arrow -> detected in FAQ (use →)`);
    if (seenQuestions.has(q)) errors.push(`[#${a.id} Q${i + 1}] duplicate FAQ question: "${q}"`);
    if (histFaqSet.has(q)) errors.push(`[#${a.id} Q${i + 1}] collides with historical FAQ question: "${q}"`);
    seenQuestions.add(q);

    for (const prev of allKnownFaqs) {
      const d = dice(ans, prev.a);
      if (d >= 0.78) errors.push(`[#${a.id} Q${i + 1}] high FAQ answer similarity ${d.toFixed(3)} vs ${prev.src}`);
    }
    allKnownFaqs.push({ src: `art-${a.id}-Q${i + 1}`, q, a: ans });
  }
  console.log(`  Checked #${a.id} [${a.pillar}] bodyHan=${bodyHan} minFaqHan=${Math.min(...a.faqs.map((x) => hanCount(x.answer)))} estSub=${subPct.toFixed(2)}%`);
}

if (errors.length) {
  console.error(`\nPREFLIGHT FAILED (${errors.length} issues):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}
console.log(`\nPREFLIGHT PASSED (${targetArticles.length} articles validated, 0 issues).`);
