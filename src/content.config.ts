import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const seoSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  robots: z.string().nullable(),
  canonical: z.string().nullable(),
  ogTitle: z.string().nullable(),
  ogDescription: z.string().nullable(),
  ogImage: z.string().nullable(),
  ogType: z.string().nullable(),
  twitterCard: z.string().nullable(),
  twitterTitle: z.string().nullable(),
  twitterDescription: z.string().nullable(),
  twitterImage: z.string().nullable(),
  jsonld: z.array(z.any()),
});

const posts = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/posts' }),
  schema: z
    .object({
      slug: z.string(),
      path: z.string(),
      url: z.string(),
      bodyClass: z.string().optional(),
      seo: seoSchema,
      title: z.string(),
      categories: z.array(z.object({ name: z.string(), href: z.string() })),
      author: z.object({ name: z.string(), href: z.string() }),
      dateDisplay: z.string(),
      dateArchive: z.string(),
      datePublished: z.string().nullable(),
      dateModified: z.string().nullable(),
      bannerImage: z.string().nullable(),
      cardImage: z.string().nullable(),
      nav: z.object({
        previous: z.object({ href: z.string(), title: z.string(), image: z.string().nullable() }).optional(),
        next: z.object({ href: z.string(), title: z.string(), image: z.string().nullable() }).optional(),
      }),
      styles: z.array(z.string()),
      links: z.array(z.string()),
      contentFile: z.string(),
      excerptFile: z.string().nullable(),
    })
    .passthrough(),
});

export const collections = { posts };
