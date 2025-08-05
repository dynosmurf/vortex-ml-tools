#!/bin/bash

# Vortex MLOps Platform Development Server
# Configuration is now handled via .env file in apps/vortex-server/.env

echo "🚀 Starting Vortex MLOps Platform..."
echo "📋 Configuration will be loaded from apps/vortex-server/.env"

# Check if .env file exists
if [ ! -f "apps/vortex-server/.env" ]; then
    echo "❌ Environment file not found: apps/vortex-server/.env"
    echo "📝 Please copy apps/vortex-server/.env.example to apps/vortex-server/.env and configure it"
    echo "💡 Make sure to set VORTEX_CONFIG_PATH to your project's vortex-ml.conf.json file"
    exit 1
fi

# Start development servers
pnpm dev
