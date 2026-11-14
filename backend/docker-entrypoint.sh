#!/bin/sh
set -e

echo "Running database migrations..."
npx prisma migrate deploy

echo "Regenerating Prisma Client types..."
npx prisma generate

echo "Starting server..."
exec node dist/server.js
