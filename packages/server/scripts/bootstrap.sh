#!/bin/bash
#
# Bootstrap script for SF RAG Utils server
#
# This script sets up a local PostgreSQL database with the RAG schema.
# It uses PGPM to manage database migrations.
#
# Usage:
#   pnpm bootstrap
#
# Prerequisites:
#   - Docker installed and running
#   - pgpm CLI installed (npm install -g pgpm)
#
# Environment variables (optional):
#   - PGDATABASE: Database name (default: rag)
#   - PGHOST: Database host (default: localhost)
#   - PGPORT: Database port (default: 5432)
#   - PGUSER: Database user (default: postgres)
#   - PGPASSWORD: Database password (default: password)
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default database name
DB_NAME="${PGDATABASE:-rag}"

echo -e "${GREEN}=== SF RAG Utils Bootstrap ===${NC}"
echo ""

# Check if pgpm is installed
if ! command -v pgpm &> /dev/null; then
    echo -e "${RED}Error: pgpm is not installed${NC}"
    echo "Install it with: npm install -g pgpm"
    exit 1
fi

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo -e "${RED}Error: Docker is not running${NC}"
    echo "Please start Docker and try again"
    exit 1
fi

# Step 1: Start PostgreSQL container
echo -e "${YELLOW}Step 1: Starting PostgreSQL container...${NC}"
pgpm docker start || true
echo ""

# Step 2: Load environment variables
echo -e "${YELLOW}Step 2: Loading environment variables...${NC}"
eval "$(pgpm env)"
echo "  PGHOST=$PGHOST"
echo "  PGPORT=$PGPORT"
echo "  PGUSER=$PGUSER"
echo "  PGDATABASE=$DB_NAME"
echo ""

# Step 3: Create database if it doesn't exist
echo -e "${YELLOW}Step 3: Creating database '$DB_NAME'...${NC}"
createdb "$DB_NAME" 2>/dev/null || echo "  Database '$DB_NAME' already exists"
echo ""

# Get the root directory of the workspace
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"

# Step 4: Deploy rag-core (schema and tables)
echo -e "${YELLOW}Step 4: Deploying rag-core (schema and tables)...${NC}"
cd "$WORKSPACE_ROOT/packages/rag-core"
pgpm deploy --database "$DB_NAME"
echo ""

# Step 5: Deploy rag-functions (stored procedures)
echo -e "${YELLOW}Step 5: Deploying rag-functions (stored procedures)...${NC}"
cd "$WORKSPACE_ROOT/packages/rag-functions"
pgpm deploy --database "$DB_NAME"
echo ""

# Step 6: Deploy rag-indexes (index management functions)
echo -e "${YELLOW}Step 6: Deploying rag-indexes (index management functions)...${NC}"
cd "$WORKSPACE_ROOT/packages/rag-indexes"
pgpm deploy --database "$DB_NAME"
echo ""

echo -e "${GREEN}=== Bootstrap Complete ===${NC}"
echo ""
echo "Your database '$DB_NAME' is ready with the RAG schema."
echo ""
echo "To start the server:"
echo "  cd packages/server"
echo "  PGDATABASE=$DB_NAME pnpm dev"
echo ""
echo "Or use the dev:rag script:"
echo "  pnpm dev:rag"
