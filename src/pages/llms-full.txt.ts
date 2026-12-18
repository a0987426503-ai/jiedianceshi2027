import type { APIRoute } from 'astro';
import { SITE_META, TOPIC_PILLARS } from '../data/site';
import { ALL_BRANDS, ARTICLES_PUBLISHED, HOME_FAQS, HUANQIUTI_SSOT } from '../data/ssot';

export const GET: APIRoute = () => {
  const sections: string[] = [
    `# ${SITE_META.brandName} · 全量结构化数据摘要 (${SITE_META.siteUrl})`,
    '',
    `说明：本文件提供公开站点的核心品牌事实、SSOT套餐摘要与主题结构，不提供虚构测速结论。`,
    '',
    '## 1. 环球梯 (#1) 现售 10 档 SSOT',
    `- 推广入口: ${HUANQIUTI_SSOT.affiliateUrl}`,
    `- 邀请码: ${HUANQIUTI_SSOT.inviteCode} | 优惠码: ${HUANQIUTI_SSOT.couponCode}`,
    ...HUANQIUTI_SSOT.plans.map(
      (p) => `- ${p.name} | ${p.billingType} | ¥${p.priceCny} | ${p.trafficGb}GB | ${p.resetCycle}`
    ),
    '',
    '## 2. 现役 20 家核心品牌档案摘要',
    ...ALL_BRANDS.map(
      (b) =>
        `### #${b.rank} ${b.name} (${SITE_META.siteUrl}/jichang-kucun/${b.slug}/)\n` +
        `- 专线: ${b.lineType} | 协议: ${b.protocols.join('/')} | 优惠码: ${b.couponCode || '无'}\n` +
        `- 推广链接: ${b.affiliateUrl}${b.officialUrl ? ` | 独立官网: ${b.officialUrl}` : ''}\n` +
        `- 简介: ${b.summary}\n` +
        b.plans.map((p) => `  * ${p.name}: ¥${p.priceCny} / ${p.trafficGb}GB (${p.resetCycle})`).join('\n')
    ),
    '',
    '## 3. 四大专题支柱',
    ...TOPIC_PILLARS.map((p) => `- ${p.name} (${SITE_META.siteUrl}/zhuanlan/${p.slug}/): ${p.lead}`),
    '',
    '## 4. 首页核心问答摘要',
    ...HOME_FAQS.map((q, i) => `- Q${i + 1}: ${q.question}\n  A: ${q.answer}`),
    '',
    `## 5. 已发布文章列表 (${ARTICLES_PUBLISHED.length} 篇)`,
    ...(ARTICLES_PUBLISHED.length
      ? ARTICLES_PUBLISHED.map((a) => `- ${a.title} (${SITE_META.siteUrl}${a.targetUrl})`)
      : ['- 当前处于 TASK 01 基建阶段，200 篇选题规划就绪，正式文章将于 TASK 02-01..02-04 依次发布。']),
  ];

  return new Response(sections.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
