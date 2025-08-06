describe('End-to-End Workflow: Task Creation → Script Edit → Execute → View Dataset', () => {
  const testTaskName = `E2E Test Task ${Date.now()}`
  const testTaskDescription = 'End-to-end test task for validating the complete workflow'
  
  const testScript = `
import pandas as pd
import json

# Create a simple test dataset
data = {
    'id': [1, 2, 3, 4, 5],
    'name': ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'],
    'score': [85, 92, 78, 96, 88],
    'department': ['Engineering', 'Marketing', 'Sales', 'Engineering', 'Marketing']
}

df = pd.DataFrame(data)

# Save as dataset
df.to_csv('test_results.csv', index=False)

# Create summary statistics
summary = {
    'total_records': len(df),
    'avg_score': df['score'].mean(),
    'max_score': df['score'].max(),
    'min_score': df['score'].min(),
    'departments': df['department'].unique().tolist()
}

print("Dataset created successfully!")
print(f"Total records: {summary['total_records']}")
print(f"Average score: {summary['avg_score']:.2f}")

# Output summary for verification
print(json.dumps(summary, indent=2))
`.trim()

  beforeEach(() => {
    // Visit the app homepage
    cy.visit('/')
    
    // Wait for app to load
    cy.get('[data-testid="app-header"]', { timeout: 10000 })
      .should('be.visible')
      .should('contain', 'Vortex ML')
  })

  it('should complete the full workflow: create task → edit script → execute → view results', () => {
    // Step 1: Navigate to Tasks page
    cy.log('**Step 1: Navigate to Tasks page**')
    cy.goToTasks()
    
    // Verify we're on the tasks page
    cy.url().should('include', '/tasks')
    cy.get('h2').should('contain', 'Tasks')
    
    // Step 2: Create a new task
    cy.log('**Step 2: Create a new task**')
    cy.createTask(testTaskName, testTaskDescription)
    
    // Verify task was created and editor is loaded
    cy.get('[data-testid="task-editor"]').should('be.visible')
    cy.get('[data-testid="task-name-display"]').should('contain', testTaskName)
    
    // Step 3: Add Python script to the task
    cy.log('**Step 3: Add Python script to the task**')
    cy.addTaskScript(testScript)
    
    // Verify script was saved
    cy.get('[data-testid="script-saved-indicator"]', { timeout: 10000 })
      .should('be.visible')
    
    // Step 4: Execute the task
    cy.log('**Step 4: Execute the task**')
    cy.get('[data-testid="execute-task-button"]')
      .should('be.visible')
      .should('not.be.disabled')
      .click()
    
    // Verify execution started
    cy.get('[data-testid="execution-status"]', { timeout: 5000 })
      .should('contain', /executing|started/)
    
    // Wait for execution to complete
    cy.log('**Waiting for task execution to complete...**')
    cy.waitForTaskExecution(testTaskName)
    
    // Step 5: Navigate to runs tab to view execution results
    cy.log('**Step 5: View execution results**')
    cy.get('[data-testid="runs-tab"]')
      .should('be.visible')
      .click()
    
    // Verify execution results are displayed
    cy.get('[data-testid="run-results"]', { timeout: 10000 })
      .should('be.visible')
    
    // Check for output indicating successful execution
    cy.get('[data-testid="run-output"]')
      .should('contain', 'Dataset created successfully!')
      .should('contain', 'Total records: 5')
      .should('contain', 'Average score:')
    
    // Step 6: Navigate to Datasets page to view generated dataset
    cy.log('**Step 6: Navigate to Datasets page**')
    cy.goToDatasets()
    
    // Verify we're on datasets page
    cy.url().should('include', '/datasets')
    
    // Look for the generated dataset
    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')
    
    // Check if the test_results.csv dataset appears
    cy.get('[data-testid="dataset-item"]')
      .should('exist')
      .and('contain', 'test_results.csv')
    
    // Step 7: View dataset contents
    cy.log('**Step 7: View dataset contents**')
    cy.get('[data-testid="dataset-item"]')
      .contains('test_results.csv')
      .click()
    
    // Verify dataset preview loads
    cy.get('[data-testid="dataset-preview"]', { timeout: 10000 })
      .should('be.visible')
    
    // Check that the dataset contains expected data
    cy.get('[data-testid="dataset-preview"]')
      .should('contain', 'Alice')
      .should('contain', 'Bob')
      .should('contain', 'Engineering')
      .should('contain', 'Marketing')
    
    cy.log('**✅ End-to-end workflow completed successfully!**')
  })

  it('should handle task execution errors gracefully', () => {
    const errorTaskName = `Error Test Task ${Date.now()}`
    const errorScript = `
# This script intentionally has an error
import pandas as pd

# This will cause an error - undefined variable
print(undefined_variable)
`.trim()

    // Navigate to tasks and create a task with an error script
    cy.goToTasks()
    cy.createTask(errorTaskName, 'Task with intentional error for testing')
    
    // Add the error script
    cy.addTaskScript(errorScript)
    
    // Execute the task
    cy.get('[data-testid="execute-task-button"]')
      .should('be.visible')
      .click()
    
    // Wait for execution to complete with error
    cy.waitForTaskExecution(errorTaskName)
    
    // Check that error is displayed
    cy.get('[data-testid="runs-tab"]').click()
    cy.get('[data-testid="run-error"]', { timeout: 10000 })
      .should('be.visible')
      .should('contain', /error|NameError|undefined_variable/)
    
    cy.log('**✅ Error handling test completed**')
  })

  it('should preserve task data across page reloads', () => {
    const persistenceTaskName = `Persistence Test ${Date.now()}`
    
    // Create and configure a task
    cy.goToTasks()
    cy.createTask(persistenceTaskName, 'Testing data persistence')
    
    const simpleScript = 'print("Hello from persistence test")'
    cy.addTaskScript(simpleScript)
    
    // Reload the page
    cy.reload()
    
    // Verify task still exists
    cy.get('[data-testid="task-list"]', { timeout: 10000 })
      .should('contain', persistenceTaskName)
    
    // Select the task and verify script is preserved
    cy.get('[data-testid="task-list"]')
      .contains(persistenceTaskName)
      .click()
    
    cy.get('[data-testid="script-tab"]').click()
    cy.get('.monaco-editor', { timeout: 10000 })
      .should('be.visible')
      .should('contain', 'Hello from persistence test')
    
    cy.log('**✅ Data persistence test completed**')
  })
})