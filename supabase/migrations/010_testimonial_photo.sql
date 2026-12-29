-- Optional client profile photo for testimonials
-- Non-destructive, idempotent migration. Leave empty to display client initials automatically.
ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';
