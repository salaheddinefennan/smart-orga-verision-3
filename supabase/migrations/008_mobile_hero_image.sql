-- Optional dedicated mobile Hero background image (< 768px only)
-- Non-destructive, idempotent migration. Leave empty to use the default clean coastal fallback photo.
ALTER TABLE public.homepage_settings
  ADD COLUMN IF NOT EXISTS mobile_hero_image_url TEXT NOT NULL DEFAULT '';
