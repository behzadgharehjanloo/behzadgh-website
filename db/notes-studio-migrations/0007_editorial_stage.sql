-- Additive only. Editorial approval never changes publication/delivery state.
ALTER TABLE studio_notes ADD COLUMN IF NOT EXISTS editorial_stage TEXT NOT NULL DEFAULT 'draft'
 CHECK (editorial_stage IN ('draft','review','ready'));
