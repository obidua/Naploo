-- Many guests avoid the number 13. By default pod numbering skips it; an owner can switch it back on.
-- Safe to run more than once.
ALTER TABLE partners ADD COLUMN IF NOT EXISTS allow_number_13 boolean NOT NULL DEFAULT false;
