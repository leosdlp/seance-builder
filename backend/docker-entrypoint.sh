#!/bin/sh
set -e

echo "🚀 Migration de la base..."
npx prisma migrate deploy

echo "▶️ Lancement du serveur"
exec node dist/server.js
