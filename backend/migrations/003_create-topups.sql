-- Up Migration
CREATE TABLE topups (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meter_id   BIGINT NOT NULL REFERENCES meters (id) ON DELETE CASCADE,
  amount_tzs NUMERIC(14, 2) NOT NULL CHECK (amount_tzs > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX topups_meter_created_idx ON topups (meter_id, created_at);

-- Down Migration
DROP TABLE topups;