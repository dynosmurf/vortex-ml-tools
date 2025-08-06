# Integration Tests

This directory contains integration tests for the Vortex ML server services.

## Structure

```
tests/
├── setup/
│   ├── test-setup.ts          # Test environment setup and database configuration
│   └── test-config.json       # Generated test configuration file
├── services/
│   └── task.service.test.ts   # TaskService integration tests
└── README.md                  # This file
```

## Running Tests

### All Tests
```bash
pnpm test
```

### Watch Mode (runs tests on file changes)
```bash
pnpm test:watch
```

### Coverage Report
```bash
pnpm test:coverage
```

### Integration Tests Only
```bash
pnpm test:integration
```

## Test Environment

The tests use a separate SQLite database and isolated file system to prevent interference with development data:

- **Test Database**: `test-data/test-vortex/vortex-ml-test.db`
- **Test Configuration**: Automatically generated in `tests/setup/test-config.json`
- **Test Data Directory**: `test-data/` (automatically cleaned up after tests)

## Test Database Setup

Each test run:
1. Creates a fresh test database with `dropSchema: true`
2. Runs database migrations automatically via TypeORM `synchronize: true`
3. Clears all data between individual tests via `beforeEach` hook
4. Cleans up all test files after test suite completion

## Adding New Tests

### Service Tests
Create new test files in `tests/services/` following the pattern:
```typescript
import { YourService } from '../../src/services/your.service';
import { getTestDataSource } from '../setup/test-setup';

describe('YourService Integration Tests', () => {
  let yourService: YourService;
  let testDataSource: any;

  beforeAll(() => {
    testDataSource = getTestDataSource();
    yourService = new YourService();
  });

  // Your tests here...
});
```

### Test Utilities
The test setup provides these utilities:
- `getTestDataSource()`: Get the test database connection
- `clearTestData()`: Manually clear all test data
- `setupTestEnvironment()`: Set up test environment (called automatically)
- `teardownTestEnvironment()`: Clean up test environment (called automatically)

## Notes

- Tests run with a 30-second timeout to accommodate database operations
- The test environment uses mocked Python execution paths
- Real Python script execution should be mocked in tests (not implemented yet)
- Database schema is automatically synchronized with entity definitions
