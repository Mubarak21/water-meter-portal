-- Up Migration
CREATE TABLE customers (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL CHECK (length(trim(name)) > 0),
  phone      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE meters (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  serial_number TEXT NOT NULL UNIQUE CHECK (length(trim(serial_number)) > 0),
  customer_id   BIGINT NOT NULL REFERENCES customers (id),
  installed_at  TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX meters_customer_id_idx ON meters (customer_id);

-- Down Migration
DROP TABLE meters;
DROP TABLE customers;