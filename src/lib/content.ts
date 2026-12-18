import site from '../content/site.json';
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export { site };

export const PH_PREFIX = 'PH: ';

/** True when a content string is a placeholder ("PH: ..."). */
export const isPlaceholder = (s: string | undefined | null) => !!s && s.startsWith(PH_PREFIX);

/** The string with any "PH: " prefix removed. */
export const stripPH = (s: string) => (isPlaceholder(s) ? s.slice(PH_PREFIX.length) : s);

export type Project = CollectionEntry<'work'> | CollectionEntry<'research'>;
/** Any page built from the case study template, other projects included. */
export type Page = Project | CollectionEntry<'projects'>;

/** URL of a case study or research page. */
export const projectHref = (p: Page) => `/${p.collection}/${p.id}/`;

/** Meta line such as "Case study · May – Jul 2026". */
export const projectMeta = (p: Project) => `${p.data.kind} · ${p.data.dates}`;

/** Resolve "work/bim-handoff" style ids from site.json into entries. */
export async function getProjects(ids: string[]): Promise<Project[]> {
  const out: Project[] = [];
  for (const ref of ids) {
    const [collection, id] = ref.split('/') as ['work' | 'research', string];
    const entry = await getEntry(collection, id);
    if (!entry) throw new Error(`site.json points at missing project "${ref}"`);
    out.push(entry);
  }
  return out;
}

export async function getSorted<C extends 'work' | 'research' | 'projects'>(c: C) {
  const all = await getCollection(c);
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Every local photo under src/assets/photos, looked up by file name from content. */
const photos = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
});
export function getPhoto(file: string | undefined) {
  if (!file) return undefined;
  const hit = photos[`/src/assets/photos/${file}`];
  if (!hit) throw new Error(`Photo "${file}" not found in src/assets/photos`);
  return hit.default;
}

/** Case study images in src/assets/figures, looked up by "project/file.png" from content. */
const figures = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/figures/**/*.{jpg,jpeg,png,webp,avif}',
  {
    eager: true,
  },
);
export function getFigure(file: string | undefined) {
  if (!file) return undefined;
  const hit = figures[`/src/assets/figures/${file}`];
  if (!hit) throw new Error(`Figure "${file}" not found in src/assets/figures`);
  return hit.default;
}
