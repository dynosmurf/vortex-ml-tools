#!/bin/bash

# Vortex MLOps Platform Development Server with Configuration
# Usage: ./start-dev.sh [config-path]

CONFIG_PATH=""

if [ "$1" != "" ]; then
    CONFIG_PATH="$1"
else
    CONFIG_PATH="/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/vortex-ml.conf.json"
fi

echo "🚀 Starting Vortex MLOps Platform..."
echo "📋 Using configuration: $CONFIG_PATH"

# Check if config file exists
if [ ! -f "$CONFIG_PATH" ]; then
    echo "❌ Configuration file not found: $CONFIG_PATH"
    echo "Please provide a valid configuration file path."
    exit 1
fi

# Export config path and start development servers
export VORTEX_CONFIG_PATH="$CONFIG_PATH"
pnpm dev:config
