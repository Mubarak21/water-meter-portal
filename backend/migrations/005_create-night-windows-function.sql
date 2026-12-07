-- Up Migration
-- Returns the start (local midnight) of the most recent COMPLETED night windows.
-- A night window runs from local 00:00 to 05:00. It counts as completed once
-- local 05:00 has passed. Seed, API and tests all use this one function, so the
-- definition of "the last 3 nights" lives in exactly one place.
CREATE FUNCTION last_night_windows(p_now TIMESTAMPTZ, p_tz TEXT, p_count INTEGER DEFAULT 3)
RETURNS SETOF TIMESTAMPTZ
LANGUAGE sql STABLE AS $$
  SELECT w.night_start
  FROM (
    SELECT (d::timestamp AT TIME ZONE p_tz) AS night_start
    FROM generate_series(
      date_trunc('day', p_now AT TIME ZONE p_tz) - make_interval(days => p_count),
      date_trunc('day', p_now AT TIME ZONE p_tz),
      interval '1 day'
    ) AS d
  ) w
  WHERE w.night_start + interval '5 hours' <= p_now
  ORDER BY w.night_start DESC
  LIMIT p_count
$$;

-- Down Migration
DROP FUNCTION last_night_windows(TIMESTAMPTZ, TEXT, INTEGER);