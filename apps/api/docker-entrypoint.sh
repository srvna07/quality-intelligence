#!/bin/sh
set -e

./node_modules/.bin/prisma migrate deploy

if [ "$RUN_SEED" = "true" ]; then
  node seed/prisma/seed.js
fi

exec node dist/main
