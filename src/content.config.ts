import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { doodles } from './lib/doodles';

/**
 * Frontmatter for case studies (src/content/work) and research pages (src/content/research).
 * Strings starting with "PH: " are placeholders and render in grey.
 * Case studies use their own field names (oneLiner, role, keyFigures...). The transform at the
 * bottom maps them onto the same shape the research pages use, so every page and card reads one shape.
 */
const meta = z.array(z.object({ label: z.string(), value: z.string() }));
const figures = z.array(z.object({ value: z.string(), label: z.string() }));

const drawing = z.enum(['bim', 'museum', 'maintenance', 'nudging', 'trust']);
const tone = z.enum(['sky', 'lime', 'peach', 'lilac', 'butter']);
const doodle = z.enum(Object.keys(doodles) as [keyof typeof doodles, ...(keyof typeof doodles)[]]);

/** Fields only this site uses: card drawing, colour, doodle, badge, card result. */
const siteFields = {
  order: z.number(),
  featured: z.boolean().default(false),
  drawing,
  tone: tone.default('sky'),
  doodle: doodle.default('pencil'),
  status: z.string().optional(),
  results: z.array(z.string()).max(2).default([]),
};

const work = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/work' }),
  schema: z
    .object({
      ...siteFields,
      title: z.string(),
      kind: z.string(),
      oneLiner: z.string(),
      tags: z.array(z.string()).default([]),
      role: z.string(),
      organisation: z.string(),
      timeline: z.string(),
      team: z.string().optional(),
      methods: z.array(z.string()).default([]),
      tools: z.array(z.string()).default([]),
      disclosure: z.string().optional(),
      keyFigures: figures.default([]),
      /** Image in src/assets/figures, e.g. "bim-handoff/bim-journey-map.png". */
      hero: z.string().optional(),
      heroAlt: z.string().default(''),
      needsApproval: z.boolean().default(false),
      next: reference('work'),
    })
    .transform((d) => ({
      ...d,
      dates: d.timeline,
      outcome: d.oneLiner,
      summary: d.oneLiner,
      figures: d.keyFigures,
      meta: [
        { label: 'Role', value: d.role },
        { label: 'Organisation', value: d.organisation },
        { label: 'Timeline', value: d.timeline },
        ...(d.team ? [{ label: 'Team', value: d.team }] : []),
        ...(d.methods.length ? [{ label: 'Methods', value: d.methods.join(', ') }] : []),
        ...(d.tools.length ? [{ label: 'Tools', value: d.tools.join(', ') }] : []),
      ],
    })),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/research' }),
  schema: z.object({
    ...siteFields,
    title: z.string(),
    shortTitle: z.string().optional(),
    kind: z.string(),
    dates: z.string(),
    outcome: z.string(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    meta,
    figures: figures.default([]),
    disclosure: z.string().optional(),
    hero: z.string().optional(),
    heroAlt: z.string().default(''),
    citation: z.string().optional(),
    paperUrl: z.string().optional(),
    next: reference('research'),
  }),
});

/**
 * Other projects: course work, side projects and papers outside HCI. Same page template as research,
 * without a card drawing; listed on /projects/.
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: z.object({
    order: z.number(),
    tone: tone.default('sky'),
    doodle: doodle.default('pencil'),
    title: z.string(),
    kind: z.string(),
    dates: z.string(),
    outcome: z.string(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    meta,
    figures: figures.default([]),
    disclosure: z.string().optional(),
    citation: z.string().optional(),
    paperUrl: z.string().optional(),
    next: reference('projects'),
  }),
});

export const collections = { work, research, projects };
