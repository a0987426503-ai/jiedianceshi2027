import { z } from 'zod';
import {
  ArticlePlanItemSchema,
  BrandProfileSchema,
  FaqItemSchema,
  HuanqiutiSsotSchema,
  PublishedArticleSchema,
  RankingLockSchema,
  type ArticlePlanItem,
  type BrandProfile,
  type FaqItem,
  type PublishedArticle,
} from './schemas';
import rankingsLockRaw from './rankings.lock.json';
import huanqiutiSsotRaw from './huanqiuti-ssot.json';
import brandsPart1Raw from './brands-part1.json';
import brandsPart2Raw from './brands-part2.json';
import homeFaqsRaw from './home-faqs.json';
import historicalIsolationRaw from './historical-23-isolation.json';
import articlesPlanRaw from './articles-plan.json';
import { PUBLISHED_ARTICLES } from './articles-published';

export const RANKINGS_LOCK = RankingLockSchema.parse(rankingsLockRaw);
export const HUANQIUTI_SSOT = HuanqiutiSsotSchema.parse(huanqiutiSsotRaw);
export const HOME_FAQS: FaqItem[] = z.array(FaqItemSchema).length(10).parse(homeFaqsRaw);

const allBrandsRaw = [...brandsPart1Raw.brands, ...brandsPart2Raw.brands];
const parsedBrands = z.array(BrandProfileSchema).length(20).parse(allBrandsRaw);

// Align strictly to persisted RANKINGS_LOCK ordering and enforce Huanqiuti SSOT
export const ALL_BRANDS: BrandProfile[] = RANKINGS_LOCK.rankings.map((lockRow) => {
  const found = parsedBrands.find((b) => b.slug === lockRow.slug);
  if (!found) {
    throw new Error(`Missing brand in SSOT for locked rank #${lockRow.rank}: ${lockRow.slug}`);
  }
  if (found.rank !== lockRow.rank || found.name !== lockRow.name || found.rankRule !== lockRow.rule) {
    throw new Error(`Ranking lock mismatch for ${lockRow.slug}`);
  }
  if (found.slug === 'huanqiuti') {
    if (
      found.affiliateUrl !== HUANQIUTI_SSOT.affiliateUrl ||
      found.couponCode !== HUANQIUTI_SSOT.couponCode ||
      found.plans.length !== HUANQIUTI_SSOT.plans.length
    ) {
      throw new Error('Huanqiuti brand profile drifted from huanqiuti-ssot.json');
    }
  }
  return found;
});

export const HUANQIUTI_BRAND: BrandProfile = (() => {
  const hq = ALL_BRANDS[0];
  if (!hq || hq.slug !== 'huanqiuti' || hq.rank !== 1) {
    throw new Error('Rank #1 must permanently be huanqiuti');
  }
  return hq;
})();

export const HISTORICAL_ISOLATION = z
  .object({
    policy: z.string().min(10),
    retiredIsolatedBrands: z
      .array(
        z.object({
          name: z.string().min(2),
          legacyIndex: z.number().int(),
          isolationReason: z.string().min(5),
        })
      )
      .length(5),
  })
  .parse(historicalIsolationRaw);

export const ARTICLES_PLAN: ArticlePlanItem[] = z
  .object({
    version: z.string().min(4),
    totalPlanned: z.literal(200),
    batchCadence: z.literal('20+20+100+60'),
    plans: z.array(ArticlePlanItemSchema).length(200),
  })
  .parse(articlesPlanRaw).plans;

export const ARTICLES_PUBLISHED: PublishedArticle[] = z
  .array(PublishedArticleSchema)
  .parse(PUBLISHED_ARTICLES);

export const ALL_ARCHIVED_PLANS = ALL_BRANDS.flatMap((brand) =>
  brand.plans.map((plan) => ({
    ...plan,
    brandSlug: brand.slug,
    brandName: brand.name,
    brandRank: brand.rank,
    couponCode: brand.couponCode,
    affiliateUrl: brand.affiliateUrl,
    lineType: brand.lineType,
    protocols: brand.protocols,
  }))
);

export function getBrandBySlug(slug: string): BrandProfile | undefined {
  return ALL_BRANDS.find((b) => b.slug === slug);
}

export function getMinMonthlyPrice(brand: BrandProfile): number | null {
  const monthly = brand.plans.filter((p) => p.billingType === 'monthly');
  if (!monthly.length) return null;
  return Math.min(...monthly.map((p) => p.priceCny));
}

export function getMinAnnualPrice(brand: BrandProfile): number | null {
  const annual = brand.plans.filter((p) => p.billingType === 'annual' || p.billingType === 'custom');
  if (!annual.length) return null;
  return Math.min(...annual.map((p) => p.priceCny));
}

export function getRankBadgeLabel(rule: BrandProfile['rankRule']): string {
  switch (rule) {
    case 'fixed_rank_1':
      return '榜首常设 · 首席推荐';
    case 'fixed_rank_2':
      return '常设亚军席';
    case 'fixed_rank_3':
      return '常设季军席';
    case 'persisted_random_4_to_6':
      return '第4–6席锁位组';
    case 'fixed_rank_7':
      return '常设第7席';
    case 'fixed_rank_8':
      return '常设第8席';
    case 'fixed_rank_9':
      return '常设第9席';
    case 'persisted_random_10_to_20':
      return '第10–20席锁位组';
  }
}

export function getBillingLabel(type: 'monthly' | 'annual' | 'onetime' | 'custom'): string {
  switch (type) {
    case 'monthly':
      return '月度周期档';
    case 'annual':
      return '年度月刷档';
    case 'onetime':
      return '不限时储值包';
    case 'custom':
      return '全年共享池';
  }
}

export function getBatchDisplayLabel(batch: string): string {
  switch (batch) {
    case 'TASK 02-01':
      return '首辑二十篇';
    case 'TASK 02-02':
      return '次辑二十篇';
    case 'TASK 02-03':
      return '扩充百篇组';
    case 'TASK 02-04':
      return '收官六十篇';
    default:
      return batch;
  }
}

export const SITE_STATS = {
  brandCount: ALL_BRANDS.length,
  planCount: ALL_ARCHIVED_PLANS.length,
  homeFaqCount: HOME_FAQS.length,
  brandFaqCount: ALL_BRANDS.reduce((sum, b) => sum + b.faqs.length, 0),
  articleFaqCount: ARTICLES_PUBLISHED.reduce((sum, a) => sum + a.faqs.length, 0),
  totalFaqCount:
    HOME_FAQS.length +
    ALL_BRANDS.reduce((sum, b) => sum + b.faqs.length, 0) +
    ARTICLES_PUBLISHED.reduce((sum, a) => sum + a.faqs.length, 0),
  plannedArticleCount: ARTICLES_PLAN.length,
  publishedArticleCount: ARTICLES_PUBLISHED.length,
};
