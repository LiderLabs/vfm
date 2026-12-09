import { z } from 'zod';

// Must match the options in frontend/src/pages/Contact.jsx.
export const CONTACT_DEPARTMENTS = [
  'General Inquiry',
  'VfM Assessments',
  'Compliance & Monitoring',
  'Media & Press',
  'Portal Support',
] as const;

export const CONTACT_STATUSES = ['new', 'in_progress', 'resolved', 'spam'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

// Public form. strictObject: unknown fields are rejected, not silently stored.
export const contactInput = z.strictObject({
  name: z.string().trim().min(1, 'Required').max(120),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')).pipe(z.string().max(254)),
  department: z.enum(CONTACT_DEPARTMENTS),
  message: z.string().trim().min(10, 'Please write at least a few words').max(5000),
  // Honeypot: real visitors never see this field, so it stays empty. Bots fill it in.
  website: z.string().max(500).optional(),
});
export type ContactInput = z.infer<typeof contactInput>;

// CMS: change a message's status.
export const contactStatusInput = z.strictObject({ status: z.enum(CONTACT_STATUSES) });

export const contactListQuery = z.object({
  status: z.enum(CONTACT_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

export const uuidParam = z.uuid();
