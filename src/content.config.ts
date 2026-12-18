import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { doodles } from './lib/doodles';

/**
 * Frontmatter for case studies (src/content/work) and research pages (src/content/research).
 * Strings starting with "PH: " are placeholders and render in grey.
 */
const meta = z.array(z.object({ label: z.string(), value: z.string() }));
const figures = z.array(
  z.object({
    value: z.string(), // the large text, e.g. "286"
    label: z.string(), // one line under it
  }),
);

const thumbnail = z.enum(['bim', 'museum', 'maintenance', 'nudging', 'trust']);
const tone = z.enum(['sky', 'lime', 'peach', 'lilac', 'butter']);
const doodle = z.enum(Object.keys(doodles) as [keyof typeof doodles, ...(keyof typeof doodles)[]]);

const shared = {
  title: z.string(),
  shortTitle: z.string().optional(),
  kind: z.string(), // "Case study", "Design project", "Research", "Paper"
  dates: z.string(),
  order: z.number(),
  featured: z.boolean().default(false),
  outcome: z.string(), // one sentence under the title in the header band
  summary: z.string(), // used on cards and in the page description
  meta,
  figures: figures.default([]),
  disclosure: z.string().optional(),
  thumbnail,
  tone: tone.default('sky'),
  /** Doodle beside the title on the page header and the next link. */
  doodle: doodle.default('pencil'),
  /** Small badge on cards, e.g. "Published". */
  status: z.string().optional(),
  /** Tag chips on cards. Keep to two or three. */
  tags: z.array(z.string()).default([]),
  /** One or two short results shown on cards. */
  results: z.array(z.string()).max(2).default([]),
  /** Optional cover image in src/assets/work, e.g. "museum-cover.png". Replaces the drawing on cards. */
  cover: z.string().optional(),
};

const work = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/work' }),
  schema: z.object({
    ...shared,
    next: reference('work'),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/research' }),
  schema: z.object({
    ...shared,
    citation: z.string().optional(),
    paperUrl: z.string().optional(),
    next: reference('research'),
  }),
});

export const collections = { work, research };
