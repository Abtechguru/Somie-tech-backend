# Setup Guide

## Prerequisites
- Node.js >= 14
- npm >= 6
- PowerShell (Windows) or bash (Linux/Mac)

## Quick Start

1. Clone and install
```powershell
git clone <repo-url>
cd Back_End
npm install
```

2. Configure environment
```powershell
# Copy sample env file
cp .env.example .env
# Edit .env with your settings
```

3. Run development server
```powershell
npm run dev
```

4. Run tests
```powershell
node tests/unit/auth.test.js
node tests/integration/api.test.js
# ... or run all tests sequentially
```

## Project Structure
```
src/
  ├── config/       # Configuration
  ├── controllers/  # Route handlers
  ├── middleware/   # Express middleware
  ├── models/       # Data models
  ├── routes/       # Express routes
  ├── services/     # Business logic
  ├── utils/        # Helpers
  └── validations/  # Input validation
tests/
  ├── unit/        # Unit tests
  └── integration/ # Integration tests
```

## Scripts
- `npm start` - Run production server
- `npm run dev` - Run development server (auto-reload)
- `npm test` - Run tests (when configured)

## Development Workflow
1. Create feature branch
2. Add tests
3. Implement feature
4. Run tests
5. Create PR