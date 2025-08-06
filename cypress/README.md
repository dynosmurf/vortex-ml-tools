# End-to-End Testing with Cypress

This directory contains comprehensive end-to-end tests for the Vortex ML platform, specifically designed to test the complete workflow: **Task Creation → Script Editing → Script Execution → Dataset Viewing**.

## Overview

The test suite was created to address the issue where the full workflow was broken after backend and frontend refactoring. These tests serve two purposes:

1. **Regression Prevention**: Ensure the workflow continues to work after future changes
2. **Debugging Aid**: Help identify specific points where the workflow breaks

## Test Structure

### Main Test Files

- **`end-to-end-workflow.cy.ts`**: Complete workflow integration test
- **`task-management.cy.ts`**: Task creation, editing, deletion, and navigation
- **`script-editor.cy.ts`**: Script editing functionality and Monaco editor features
- **`dataset-management.cy.ts`**: Dataset viewing, filtering, and preview functionality

### Supporting Files

- **`cypress/support/commands.ts`**: Custom Cypress commands for common actions
- **`cypress/fixtures/test-data.json`**: Sample data for testing
- **`cypress.config.ts`**: Cypress configuration

## Running the Tests

### Prerequisites

1. Ensure dependencies are installed:
   ```bash
   pnpm install
   ```

2. Start the development servers:
   ```bash
   pnpm dev
   ```
   This will start both the client (http://localhost:5173) and server (http://localhost:3000)

### Test Execution Options

#### 1. Interactive Mode (Recommended for Development)
```bash
# Start servers and open Cypress UI
pnpm test:e2e:open
```

#### 2. Headless Mode (CI/CD)
```bash
# Run all tests headlessly
pnpm test:e2e:headless
```

#### 3. Standard Run (with GUI)
```bash
# Run tests with Cypress runner
pnpm test:e2e
```

#### 4. Manual Setup
```bash
# Start servers manually in one terminal
pnpm dev

# Run Cypress in another terminal
pnpm cypress:open
# or
pnpm cypress:run
```

## Test Scenarios

### 1. End-to-End Workflow Test

**What it tests**: Complete user journey from task creation to dataset viewing

**Steps**:
1. Navigate to Tasks page
2. Create a new task with metadata
3. Add Python script that generates data
4. Execute the task
5. Wait for execution completion
6. View execution results in runs tab
7. Navigate to Datasets page
8. Verify generated dataset appears
9. View dataset contents

**Expected outcomes**:
- Task creates successfully
- Script saves and executes
- Output shows successful execution
- Dataset appears in dataset list
- Dataset preview shows expected data

### 2. Error Handling Test

**What it tests**: System behavior when script execution fails

**Steps**:
1. Create task with intentionally broken script
2. Execute the task
3. Verify error is displayed properly
4. Check error information is helpful

### 3. Data Persistence Test

**What it tests**: Data survives page reloads

**Steps**:
1. Create and configure task
2. Reload page
3. Verify task still exists with same configuration

## Custom Cypress Commands

The test suite includes custom commands for common actions:

- `cy.goToTasks()` - Navigate to Tasks page
- `cy.goToDatasets()` - Navigate to Datasets page
- `cy.createTask(name, description)` - Create a new task
- `cy.addTaskScript(script)` - Add Python script to task
- `cy.waitForTaskExecution(taskName)` - Wait for task to complete execution

## Debugging Failed Tests

### 1. Check Test Data IDs

All UI components have been annotated with `data-testid` attributes. If tests fail to find elements:

- Verify the component still has the expected `data-testid`
- Check if UI structure has changed
- Use Cypress selector playground to identify correct selectors

### 2. Verify Server Communication

Tests assume:
- Client runs on http://localhost:5173
- Server runs on http://localhost:3000
- tRPC endpoints are accessible

### 3. Check Console Output

Failed tests will show:
- Cypress test runner logs
- Browser console errors
- Network request failures

### 4. Database State

Tests may fail if:
- Database is in unexpected state
- Previous test data interferes
- Required test data is missing

## Known Issues and Workarounds

### 1. Monaco Editor Loading

The Monaco editor (script editor) can be slow to load. Tests include:
- Longer timeouts for editor interactions
- Explicit waits for editor to be ready
- Force: true options for typing in Monaco

### 2. Task Execution Timing

Task execution is asynchronous. Tests:
- Poll for status changes
- Use generous timeouts (30 seconds)
- Check multiple status indicators

### 3. Dataset Loading

Dataset previews may be slow. Tests:
- Wait for dataset list to load
- Check for loading indicators
- Verify data appears before proceeding

## Extending the Tests

### Adding New Test Cases

1. Create new `.cy.ts` file in `cypress/e2e/`
2. Use existing custom commands
3. Follow existing patterns for waiting and assertions

### Adding New Custom Commands

1. Add command definition to `cypress/support/commands.ts`
2. Add TypeScript types to the interface
3. Use in test files

### Test Data Management

1. Add test data to `cypress/fixtures/test-data.json`
2. Load in tests with `cy.fixture()`
3. Use dynamic data (timestamps) to avoid conflicts

## Integration with CI/CD

The test suite is designed to work in CI/CD environments:

1. Use `pnpm test:e2e:headless` for automated runs
2. Tests will fail fast on first error
3. Screenshots are captured on failures
4. No video recording by default (configurable)

## Troubleshooting Common Issues

### "Cypress could not be downloaded"
- Check internet connectivity
- Try setting HTTP_PROXY environment variable
- Run `npx cypress install` manually

### "Application not found"
- Ensure dev servers are running
- Check port numbers match configuration
- Verify no other applications are using the ports

### "Element not found"
- Check if UI components have correct `data-testid` attributes
- Verify element is visible (not hidden by CSS)
- Increase timeout if element loads slowly

### Tests pass individually but fail when run together
- Add cleanup between tests
- Use unique test data (timestamps)
- Check for race conditions

## Contributing

When modifying the application:

1. **Maintain test IDs**: Don't remove `data-testid` attributes
2. **Update tests**: If UI changes significantly, update corresponding tests
3. **Run tests**: Verify tests still pass after changes
4. **Add new tests**: For new features, add corresponding test coverage

## Performance Considerations

- Tests run against development build (slower than production)
- Database operations may be slower in test environment
- Monaco editor initialization adds 2-3 seconds per test
- Network requests are real (not mocked)

For faster feedback during development, run individual test files or use `only()` to focus on specific tests.