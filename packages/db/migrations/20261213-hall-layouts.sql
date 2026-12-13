-- Hall layout: real dimensions of the pod hall plus where every pod stack,
-- amenity and door sits. All sizes in millimetres, origin top-left, y grows down.
CREATE TABLE IF NOT EXISTS hall_layouts (
  partner_id uuid PRIMARY KEY REFERENCES partners(id) ON DELETE CASCADE,
  width_mm integer NOT NULL,
  depth_mm integer NOT NULL,
  ceiling_mm integer NOT NULL DEFAULT 3000,
  entry_side varchar(8) NOT NULL DEFAULT 'bottom',
  objects jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamp NOT NULL DEFAULT now()
);
