#!/bin/sh
# Runs every time the API container starts. Each step is safe to repeat.
set -e

echo "Applying database migrations..."
node node_modules/node-pg-migrate/bin/node-pg-migrate.js up -m migrations

echo "Seeding demo data if the database is empty..."
node dist/seed/index.js --if-empty

echo "Starting the API..."
exec node dist/server.js