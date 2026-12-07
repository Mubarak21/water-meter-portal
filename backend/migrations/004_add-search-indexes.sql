-- Up Migration
-- Trigram indexes make ILIKE '%term%' searches on names and serials fast.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX customers_name_trgm_idx ON customers USING gin (name gin_trgm_ops);
CREATE INDEX meters_serial_trgm_idx ON meters USING gin (serial_number gin_trgm_ops);

-- Down Migration
DROP INDEX meters_serial_trgm_idx;
DROP INDEX customers_name_trgm_idx;