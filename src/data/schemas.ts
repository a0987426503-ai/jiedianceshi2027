import { z } from 'zod';

export const FaqItemSchema = z.object({
  question: z.string().min(8),
  answer: z.string().min(50),
});

export const PlanItemSchema = z.object({
  id: z.string().min(3),
  name: z.string().min(2),
  billingType: z.enum(['monthly', 'annual', 'onetime', 'custom']),
  priceCny: z.number().positive(),
  trafficGb: z.number().positive(),
  resetCycle: z.string().min(4),
  unitPriceNote: z.string().min(4),
  status: z.enum(['active', 'reference_archived']),
  sourceRef: z.string().min(4),
});

export const BrandProfileSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(2),
  rank: z.number().int().min(1).max(20),
  rankRule: z.enum([
    'fixed_rank_1',
    'fixed_rank_2',
    'fixed_rank_3',
    'persisted_random_4_to_6',
    'fixed_rank_7',
    'fixed_rank_8',
    'fixed_rank_9',
    'persisted_random_10_to_20',
  ]),
  officialUrl: z.url().nullable(),
  affiliateEnabled: z.literal(true),
  affiliateUrl: z.url(),
  inviteCode: z.string().min(4),
  couponCode: z.string().nullable(),
  lineType: z.string().min(2),
  protocols: z.array(z.string().min(2)).min(1),
  positioningTag: z.string().min(4),
  summary: z.string().min(30),
  highlights: z.array(z.string().min(8)).min(3),
  suitableScenarios: z.array(z.string().min(4)).min(3),
  cautionBoundaries: z.array(z.string().min(10)).min(2),
  referenceAsOf: z.literal('2026-12'),
  plans: z.array(PlanItemSchema).min(1),
  faqs: z.array(FaqItemSchema).length(10),
});

export const RankingLockSchema = z.object({
  version: z.string().min(4),
  generatedAt: z.string().min(10),
  domain: z.literal('jiedianceshi2027.homes'),
  immutablePolicy: z.string().min(10),
  rankings: z
    .array(
      z.object({
        rank: z.number().int().min(1).max(20),
        slug: z.string().min(2),
        name: z.string().min(2),
        rule: z.string().min(4),
      })
    )
    .length(20),
});

export const HuanqiutiSsotSchema = z.object({
  brandId: z.literal('huanqiuti'),
  brandName: z.literal('环球梯'),
  fixedRank: z.literal(1),
  officialUrl: z.null(),
  affiliateUrl: z.literal('https://123pps01.huanqiutiaff.com/#/?code=j5VBUvw0'),
  inviteCode: z.literal('j5VBUvw0'),
  couponCode: z.literal('HQ66'),
  lineType: z.literal('IEPL 物理专线'),
  protocols: z.array(z.string()).min(1),
  referenceAsOf: z.literal('2026-12'),
  lowestMonthlyPriceCny: z.literal(19),
  lowestMonthlyTrafficGb: z.literal(110),
  studentAnnualPriceCny: z.literal(96),
  studentMonthlyQuotaGb: z.literal(60),
  retiredPlanPolicy: z.literal('ban_15_cny_plan_strictly_enforced'),
  plans: z.array(PlanItemSchema).length(10),
});

export const ArticlePlanItemSchema = z.object({
  id: z.number().int().min(1).max(200),
  batch: z.enum(['TASK 02-01', 'TASK 02-02', 'TASK 02-03', 'TASK 02-04']),
  pillar: z.enum(['ceshi-guifan', 'xianlu-jiedian', 'kehuduan-tiaoyou', 'xuanxing-bizheng']),
  slug: z.string().min(5),
  targetUrl: z.string().startsWith('/ceshi-baogao/'),
  title: z.string().min(10),
  primaryKeyword: z.string().min(3),
  searchIntent: z.enum(['commercial', 'comparison', 'informational', 'diagnostic']),
  relatedBrands: z.array(z.string()).min(1),
  plannedFaqs: z.literal(10),
});

export const PublishedArticleSchema = z.object({
  id: z.number().int().min(1).max(200),
  batch: z.enum(['TASK 02-01', 'TASK 02-02', 'TASK 02-03', 'TASK 02-04']),
  pillar: z.enum(['ceshi-guifan', 'xianlu-jiedian', 'kehuduan-tiaoyou', 'xuanxing-bizheng']),
  slug: z.string().min(5),
  targetUrl: z.string().startsWith('/ceshi-baogao/'),
  title: z.string().min(10),
  description: z.string().min(40),
  primaryKeyword: z.string().min(3),
  publishedAt: z.string().min(10),
  updatedAt: z.string().min(10),
  readingMinutes: z.number().int().min(3),
  answerFirst: z.string().min(50),
  relatedBrands: z.array(z.string()).min(1),
  sections: z
    .array(
      z.object({
        heading: z.string().min(4),
        paragraphs: z.array(z.string().min(30)).min(1),
        table: z
          .object({
            headers: z.array(z.string()),
            rows: z.array(z.array(z.string())),
          })
          .optional(),
      })
    )
    .min(3),
  faqs: z.array(FaqItemSchema).length(10),
});

export type BrandProfile = z.infer<typeof BrandProfileSchema>;
export type FaqItem = z.infer<typeof FaqItemSchema>;
export type PlanItem = z.infer<typeof PlanItemSchema>;
export type ArticlePlanItem = z.infer<typeof ArticlePlanItemSchema>;
export type PublishedArticle = z.infer<typeof PublishedArticleSchema>;
