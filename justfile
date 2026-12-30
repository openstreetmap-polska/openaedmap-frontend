# List available recipes
list:
    @just --list

# Install dependencies
install:
    bun install

# Run the app in development mode at http://127.0.0.1:5173
dev:
    bun dev

# Build the app for production into build/
prod:
    bun prod

# Type-check with TypeScript
typecheck:
    bun typecheck

# Run linter and formatter checks (as in CI)
check:
    bun check

# Apply linter and formatter fixes
lint-fix:
    bun lint-fix

# Run tests
test:
    bun test

# Check translation files for JSON syntax errors
translations:
    jq . public/locales/*/translation.json > /dev/null

# Run all checks that CI runs
ci: translations typecheck check test prod

# Create map sprites from marker icons
sprites:
    bunx -p @beyondtracks/spritezero-cli spritezero ./public/img/sprite ./src/marker_icons
    bunx -p @beyondtracks/spritezero-cli spritezero --ratio=2 ./public/img/sprite@2x ./src/marker_icons
    bunx -p @beyondtracks/spritezero-cli spritezero --ratio=4 ./public/img/sprite@4x ./src/marker_icons

# Upgrade dependencies interactively
upgrade:
    bun update --interactive
