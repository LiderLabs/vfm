import { z } from 'zod';

// ---- shared field rules ----

// A link on the homepage must stay inside the site: a path like /about, /pages/mandate or
// /about#values. External URLs, javascript: and protocol-relative (//host) links are refused,
// so an editor can never turn a button into a redirect to somewhere else.
const internalLink = z
  .string()
  .trim()
  .max(200)
  .regex(/^\/(?!\/)[A-Za-z0-9\-_/]*(#[A-Za-z0-9\-_]+)?$/, 'Must be a site path such as /about or /about#values');

// Images are stored as URLs only. Base64 "data:" images (what the mock editor produced) are refused:
// they bloat the database and every public page load.
const imageRef = z
  .string()
  .trim()
  .max(2000)
  .regex(/^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/, 'Must be an https:// URL or a site path such as /hero-bg.jpg');

const text = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1, 'Required').max(max);

// ---- homepage ----

export const heroSlideInput = z.strictObject({
  headline1: requiredText(120),
  headline2: text(120).default(''),
  subheadline: text(500).default(''),
  btnText: requiredText(60),
  btnLink: internalLink,
  bgImage: imageRef,
});

export const statInput = z.strictObject({
  label: requiredText(80),
  value: requiredText(40),
});

export const actionInput = z.strictObject({
  title: requiredText(80),
  description: text(500).default(''),
  link: internalLink,
});

// PUT /homepage replaces the whole homepage with this. Order of the arrays is the display order.
export const homepageInput = z.strictObject({
  heroSlides: z.array(heroSlideInput).min(1, 'At least one hero slide is required').max(8),
  stats: z.array(statInput).max(8),
  publicActions: z.array(actionInput).max(6),
});

export type HomepageInput = z.infer<typeof homepageInput>;

// ---- pages ----

export const slugParam = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);

export const pagePatchInput = z
  .strictObject({
    title: requiredText(150).optional(),
    summary: text(300).optional(),
    body: z.string().max(100_000).optional(),
    heroImage: imageRef.nullable().optional(), // null removes the image
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');

export type PagePatchInput = z.infer<typeof pagePatchInput>;
