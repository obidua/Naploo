-- Pod sizes per hotel: the owner sets the real length and width of a single, double and king pod
-- (pods come from different makers). Empty means the standard sizes. Safe to run more than once.
ALTER TABLE partners ADD COLUMN IF NOT EXISTS pod_sizes jsonb;
