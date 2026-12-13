-- Seat-map: every pod gets a grid position (row + column), a deck and an optional tag.
ALTER TABLE pods ADD COLUMN IF NOT EXISTS row_label varchar(10);
ALTER TABLE pods ADD COLUMN IF NOT EXISTS col_no integer;
ALTER TABLE pods ADD COLUMN IF NOT EXISTS deck varchar(8);
ALTER TABLE pods ADD COLUMN IF NOT EXISTS tag varchar(30);

-- Several pods booked in one go share a group id (one payment, one confirmation).
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS group_id uuid;
CREATE INDEX IF NOT EXISTS idx_bookings_group_id ON bookings(group_id) WHERE group_id IS NOT NULL;

-- Backfill from the existing pod sets: section letter = row, set order inside the
-- section = column, upper/lower from position (standalone single = lower deck).
WITH ordered AS (
  SELECT ps.id,
         COALESCE(NULLIF(ps.section, ''), 'A') AS row_label,
         ROW_NUMBER() OVER (PARTITION BY ps.partner_id, COALESCE(NULLIF(ps.section, ''), 'A'), ps.floor ORDER BY ps.set_number) AS col_no
  FROM pod_sets ps
)
UPDATE pods p
   SET row_label = COALESCE(p.row_label, o.row_label),
       col_no = COALESCE(p.col_no, o.col_no),
       deck = COALESCE(p.deck, CASE WHEN p.position = 'upper' THEN 'upper' ELSE 'lower' END)
  FROM ordered o
 WHERE p.pod_set_id = o.id;
UPDATE pods SET deck = 'lower' WHERE deck IS NULL;
