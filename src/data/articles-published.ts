import type { PublishedArticle } from './schemas';
import { PILLAR_A_BATCH1 } from './articles/task02-01/pillar-a-testing';
import { PILLAR_B_BATCH1 } from './articles/task02-01/pillar-b-network';
import { PILLAR_C_BATCH1 } from './articles/task02-01/pillar-c-clients';
import { PILLAR_D_BATCH1 } from './articles/task02-01/pillar-d-selection';
import { PILLAR_A_BATCH2 } from './articles/task02-02/pillar-a-testing';
import { PILLAR_B_BATCH2 } from './articles/task02-02/pillar-b-network';
import { PILLAR_C_BATCH2 } from './articles/task02-02/pillar-c-clients';
import { PILLAR_D_BATCH2 } from './articles/task02-02/pillar-d-selection';
import { CHUNK_01_BATCH3 } from './articles/task02-03/chunk-01-id041-050';
import { CHUNK_02_BATCH3 } from './articles/task02-03/chunk-02-id051-060';
import { CHUNK_03_BATCH3 } from './articles/task02-03/chunk-03-id061-070';
import { CHUNK_04_BATCH3 } from './articles/task02-03/chunk-04-id071-080';
import { CHUNK_05_BATCH3 } from './articles/task02-03/chunk-05-id081-090';
import { CHUNK_06_BATCH3 } from './articles/task02-03/chunk-06-id091-100';
import { CHUNK_07_BATCH3 } from './articles/task02-03/chunk-07-id101-110';
import { CHUNK_08_BATCH3 } from './articles/task02-03/chunk-08-id111-120';
import { CHUNK_09_BATCH3 } from './articles/task02-03/chunk-09-id121-130';
import { CHUNK_10_BATCH3 } from './articles/task02-03/chunk-10-id131-140';
import { CHUNK_01_BATCH4 } from './articles/task02-04/chunk-01-id141-150';
import { CHUNK_02_BATCH4 } from './articles/task02-04/chunk-02-id151-160';
import { CHUNK_03_BATCH4 } from './articles/task02-04/chunk-03-id161-170';
import { CHUNK_04_BATCH4 } from './articles/task02-04/chunk-04-id171-180';
import { CHUNK_05_BATCH4 } from './articles/task02-04/chunk-05-id181-190';
import { CHUNK_06_BATCH4 } from './articles/task02-04/chunk-06-id191-200';

/**
 * 分批次正式上线长文唯一发布入口：
 * - TASK 02-01：首批 20 篇深度长文（ID 1–20，每篇配套 10 条独立 FAQ，共 200 FAQ）。
 * - TASK 02-02：第二批 20 篇深度长文（ID 21–40，每篇配套 10 条独立 FAQ，累计 40 篇 / 400 文章 FAQ）。
 * - TASK 02-03：第三批 100 篇深度长文（ID 41–140，每篇配套 10 条独立 FAQ，累计 140 篇 / 1,400 文章 FAQ）。
 * - TASK 02-04：终轮收官 60 篇深度长文（ID 141–200，每篇配套 10 条独立 FAQ，全站总计 200 篇 / 2,000 文章 FAQ）。
 */
export const PUBLISHED_ARTICLES: PublishedArticle[] = [
  ...PILLAR_A_BATCH1,
  ...PILLAR_B_BATCH1,
  ...PILLAR_C_BATCH1,
  ...PILLAR_D_BATCH1,
  ...PILLAR_A_BATCH2,
  ...PILLAR_B_BATCH2,
  ...PILLAR_C_BATCH2,
  ...PILLAR_D_BATCH2,
  ...CHUNK_01_BATCH3,
  ...CHUNK_02_BATCH3,
  ...CHUNK_03_BATCH3,
  ...CHUNK_04_BATCH3,
  ...CHUNK_05_BATCH3,
  ...CHUNK_06_BATCH3,
  ...CHUNK_07_BATCH3,
  ...CHUNK_08_BATCH3,
  ...CHUNK_09_BATCH3,
  ...CHUNK_10_BATCH3,
  ...CHUNK_01_BATCH4,
  ...CHUNK_02_BATCH4,
  ...CHUNK_03_BATCH4,
  ...CHUNK_04_BATCH4,
  ...CHUNK_05_BATCH4,
  ...CHUNK_06_BATCH4,
];
