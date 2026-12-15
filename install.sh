#!/usr/bin/env bash
# PRO+ Installer — Linux / macOS
set -e

PURPLE='\033[0;35m'
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e ""
echo -e "${PURPLE} =========================================${NC}"
echo -e "${PURPLE}  PRO+  Advanced Discord Selfbot v2.2.3a ${NC}"
echo -e "${PURPLE} =========================================${NC}"
echo -e ""

# Check Node.js
if ! command -v node &>/dev/null; then
    echo -e "${RED}[!] Node.js not found.${NC}"
    echo -e "${YELLOW}    Install Node.js 18+ from https://nodejs.org${NC}"
    echo -e "    or via nvm: https://github.com/nvm-sh/nvm"
    exit 1
fi

NODE_VER=$(node --version)
echo -e "${GREEN}[+] Node.js ${NODE_VER} found.${NC}"

# Install dependencies (production only)
echo -e ""
echo -e "[i] Installing dependencies..."
npm install --omit=dev
echo -e "${GREEN}[+] Dependencies installed.${NC}"

# Create .env from example if missing
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${YELLOW}[+] Created .env from .env.example${NC}"
        echo -e ""
        echo -e "${YELLOW} =============================================${NC}"
        echo -e "${YELLOW}  ACTION REQUIRED: Edit .env before starting  ${NC}"
        echo -e "${YELLOW} =============================================${NC}"
        echo -e ""
        echo -e "  Set these values in .env:"
        echo -e "    APP_USER  — dashboard username"
        echo -e "    APP_PASS  — dashboard password"
        echo -e "    PREFIX    — command prefix (e.g. .)"
        echo -e ""
    fi
else
    echo -e "[+] .env already exists, skipping."
fi

echo -e ""
echo -e "${GREEN} =========================================${NC}"
echo -e "${GREEN}  Installation complete!${NC}"
echo -e ""
echo -e "  To start PRO+:   npm start"
echo -e "  Dashboard:       http://localhost:3000"
echo -e "${GREEN} =========================================${NC}"
echo -e ""
