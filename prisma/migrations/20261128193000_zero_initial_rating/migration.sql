-- New profiles start at zero. Existing ratings and immutable ledger rows are retained.
ALTER TABLE profile ALTER COLUMN rating SET DEFAULT 0;
