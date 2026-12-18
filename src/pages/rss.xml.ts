import type { APIRoute } from 'astro';
import { SITE_META } from '../data/site';
import { ALL_BRANDS, ARTICLES_PUBLISHED } from '../data/ssot';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = () => {
  const items = [
    {
      title: `${SITE_META.brandName} · 第1名环球梯10档权威SSOT专刊`,
      link: `${SITE_META.siteUrl}/huanqiuti-teji/`,
      desc: '环球梯现售十档权威SSOT数据、最低月付¥19、学生年付¥96及优惠码HQ66指南。',
    },
    ...ALL_BRANDS.map((b) => ({
      title: `#${b.rank} ${b.name} 机场档案与资费评测口径`,
      link: `${SITE_META.siteUrl}/jichang-kucun/${b.slug}/`,
      desc: b.summary,
    })),
    ...ARTICLES_PUBLISHED.map((a) => ({
      title: a.title,
      link: `${SITE_META.siteUrl}${a.targetUrl}`,
      desc: a.description,
    })),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '<channel>',
    `<title>${escapeXml(SITE_META.brandName)}</title>`,
    `<link>${SITE_META.siteUrl}/</link>`,
    `<description>${escapeXml(SITE_META.description)}</description>`,
    '<language>zh-CN</language>',
    ...items.map(
      (it) =>
        `<item><title>${escapeXml(it.title)}</title><link>${escapeXml(it.link)}</link><guid>${escapeXml(it.link)}</guid><description>${escapeXml(it.desc)}</description></item>`
    ),
    '</channel>',
    '</rss>',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
