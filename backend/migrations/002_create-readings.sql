-- Up Migration
CREATE TABLE readings (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meter_id     BIGINT NOT NULL REFERENCES meters (id) ON DELETE CASCADE,
  recorded_at  TIMESTAMPTZ NOT NULL,
  -- Cumulative litres since installation, exactly as the meter reports it.
  litres_total NUMERIC(14, 2) NOT NULL CHECK (litres_total >= 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- One reading per meter per timestamp. This is what makes duplicates impossible,
  -- and its index also serves "latest reading" and "readings in a time range".
  CONSTRAINT readings_meter_time_unique UNIQUE (meter_id, recorded_at)
);

-- Down Migration
DROP TABLE readings;