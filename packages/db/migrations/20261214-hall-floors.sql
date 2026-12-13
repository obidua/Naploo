-- Hall layout per floor: every floor gets its own size, entrance, pods and amenities.
-- Existing rows become floor 1. Safe to run more than once.
ALTER TABLE hall_layouts ADD COLUMN IF NOT EXISTS floor integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'hall_layouts' AND c.contype = 'p'
      AND (SELECT array_agg(a.attname ORDER BY a.attname) FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum = ANY (c.conkey)) = ARRAY['floor','partner_id']::name[]
  ) THEN
    ALTER TABLE hall_layouts DROP CONSTRAINT IF EXISTS hall_layouts_pkey;
    ALTER TABLE hall_layouts ADD PRIMARY KEY (partner_id, floor);
  END IF;
END $$;
