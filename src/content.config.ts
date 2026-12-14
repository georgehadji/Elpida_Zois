import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blood = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blood' }),
  schema: z.object({
    title: z.string(),
    number: z.number().int().min(1),
    summary: z.string(),
    published: z.coerce.date(),
    updated: z.coerce.date(),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string(), updated: z.coerce.date() }),
});

export const collections = { blood, pages };
