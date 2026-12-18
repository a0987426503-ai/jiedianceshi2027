import type { APIRoute } from 'astro';
import { SITE_META, TOPIC_PILLARS } from '../data/site';
import { ALL_BRANDS, ARTICLES_PUBLISHED, HUANQIUTI_SSOT, SITE_STATS } from '../data/ssot';

export const GET: APIRoute = () => {
  const lines = [
    `# ${SITE_META.brandName} (${SITE_META.domain})`,
    '',
    `> ${SITE_META.description}`,
    '',
    '## 核心业务索引',
    `- [首页总览](${SITE_META.siteUrl}/): 20家核心机场排行榜与测试口径入口`,
    `- [核心机场推荐榜单](${SITE_META.siteUrl}/ceshi-bang/): 1-20名持久化顺位清单`,
    `- [环球梯 (#1) 权威专刊](${SITE_META.siteUrl}/huanqiuti-teji/): 永久第1名主推品牌 10 档 SSOT（月付 ¥${HUANQIUTI_SSOT.lowestMonthlyPriceCny} 起、优惠码 ${HUANQIUTI_SSOT.couponCode}）`,
    `- [20家现役机场档案库](${SITE_META.siteUrl}/jichang-kucun/): 共 ${SITE_STATS.brandCount} 家品牌与 ${SITE_STATS.planCount} 档参考套餐`,
    `- [78档参考套餐对比表](${SITE_META.siteUrl}/taocan-bijiao/)`,
    `- [1v1 品牌对比工作台](${SITE_META.siteUrl}/pinpai-pk/)`,
    `- [单GB与倍率算价器](${SITE_META.siteUrl}/danwei-suanjia/)`,
    `- [节点测试方法论](${SITE_META.siteUrl}/ceshi-fangfa/): 零虚构自测规范与采集口径`,
    `- [专线与协议百科](${SITE_META.siteUrl}/xieyi-shiyanshi/)`,
    `- [客户端兼容适配](${SITE_META.siteUrl}/kehuduan-shipei/)`,
    `- [200篇内容规划台账](${SITE_META.siteUrl}/ceshi-baogao/)`,
    `- [全站FAQ问答中心](${SITE_META.siteUrl}/baike-wenda/): ${SITE_STATS.totalFaqCount} 条问答`,
    '',
    '## 四大专题支柱',
    ...TOPIC_PILLARS.map((p) => `- [${p.name}](${SITE_META.siteUrl}/zhuanlan/${p.slug}/): ${p.lead}`),
    '',
    '## 现役核心品牌顺位',
    ...ALL_BRANDS.map((b) => `- #${b.rank} ${b.name} (${SITE_META.siteUrl}/jichang-kucun/${b.slug}/)`),
    '',
    `## 已发布专题指南 (${ARTICLES_PUBLISHED.length} 篇)`,
    ...ARTICLES_PUBLISHED.map((a) => `- #${a.id} [${a.batch}] ${a.title} (${SITE_META.siteUrl}${a.targetUrl})`),
    '',
    `## 联系渠道`,
    `- Telegram: ${SITE_META.telegramHandle} (${SITE_META.telegramUrl})`,
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
