describe('Script Editor Tests', () => {
  const testTaskName = `Script Editor Test ${Date.now()}`

  beforeEach(() => {
    cy.visit('/')
    cy.goToTasks()
    cy.createTask(testTaskName, 'Task for testing script editor')
  })

  it('should load Monaco editor and allow script editing', () => {
    // Navigate to script tab
    cy.get('[data-testid="script-tab"]')
      .should('be.visible')
      .click()

    // Wait for Monaco editor to load
    cy.get('.monaco-editor', { timeout: 15000 })
      .should('be.visible')

    // Verify editor is interactive
    cy.get('.monaco-editor textarea')
      .should('be.visible')
      .focus()
  })

  it('should save script content', () => {
    const testScript = `
# Test Python script
import pandas as pd
print("Hello, Vortex ML!")

data = {'col1': [1, 2, 3], 'col2': ['A', 'B', 'C']}
df = pd.DataFrame(data)
print(df)
`.trim()

    cy.addTaskScript(testScript)

    // Verify script was saved
    cy.get('[data-testid="script-saved-indicator"]')
      .should('be.visible')

    // Reload page and verify script persists
    cy.reload()
    
    cy.get('[data-testid="task-list"]')
      .contains(testTaskName)
      .click()

    cy.get('[data-testid="script-tab"]').click()
    
    cy.get('.monaco-editor', { timeout: 10000 })
      .should('be.visible')
      .should('contain', 'Hello, Vortex ML!')
  })

  it('should provide syntax highlighting and error detection', () => {
    const invalidScript = `
# Invalid Python script
import pandas
def invalid_function(
    # Missing closing parenthesis and colon
print("This is invalid")
`.trim()

    cy.get('[data-testid="script-tab"]').click()
    
    cy.get('.monaco-editor textarea')
      .focus()
      .clear({ force: true })
      .type(invalidScript, { force: true })

    // Check for syntax error indicators in Monaco
    cy.get('.monaco-editor')
      .should('be.visible')
    
    // Monaco should show error squiggles or markers
    cy.get('.monaco-editor .squiggly-error, .monaco-editor .squiggly-warning', { timeout: 5000 })
      .should('exist')
  })

  it('should show script execution status', () => {
    const executableScript = `
print("Script execution test")
result = 2 + 2
print(f"2 + 2 = {result}")
`.trim()

    cy.addTaskScript(executableScript)

    // Execute the script
    cy.get('[data-testid="execute-task-button"]')
      .should('be.visible')
      .click()

    // Check execution status
    cy.get('[data-testid="execution-status"]')
      .should('contain', /executing|running/)

    // Wait for completion
    cy.waitForTaskExecution(testTaskName)

    // Check final status
    cy.get('[data-testid="execution-status"]')
      .should('contain', /completed|success|error/)
  })

  it('should handle large scripts efficiently', () => {
    // Generate a larger script
    const largeScript = `
# Large test script
import pandas as pd
import numpy as np

# Create multiple datasets
${Array.from({ length: 20 }, (_, i) => `
data_${i} = pd.DataFrame({
    'id': range(100),
    'value_${i}': np.random.randn(100),
    'category': ['A', 'B', 'C'] * 33 + ['A']
})
print(f"Dataset ${i} created with {len(data_${i})} rows")
`).join('\n')}

print("All datasets created successfully")
`.trim()

    cy.get('[data-testid="script-tab"]').click()
    
    cy.get('.monaco-editor textarea')
      .focus()
      .clear({ force: true })

    // Type script in chunks to avoid timeout
    const chunks = largeScript.match(/.{1,200}/g) || [largeScript]
    chunks.forEach((chunk, index) => {
      cy.get('.monaco-editor textarea')
        .type(chunk, { force: true, delay: 0 })
    })

    // Save the script
    cy.get('[data-testid="save-script-button"]')
      .should('be.visible')
      .click()

    // Verify it saved without issues
    cy.get('[data-testid="script-saved-indicator"]', { timeout: 10000 })
      .should('be.visible')
  })

  it('should provide code completion and IntelliSense', () => {
    cy.get('[data-testid="script-tab"]').click()
    
    cy.get('.monaco-editor textarea')
      .focus()
      .clear({ force: true })
      .type('import pandas as pd\npd.', { force: true })

    // Trigger IntelliSense
    cy.get('.monaco-editor textarea')
      .trigger('keydown', { key: 'Control', ctrlKey: true })
      .trigger('keydown', { key: ' ', ctrlKey: true })

    // Check if suggestions appear
    cy.get('.suggest-widget, .monaco-editor .suggest-widget', { timeout: 5000 })
      .should('exist')
  })

  it('should allow script templates and examples', () => {
    cy.get('[data-testid="script-tab"]').click()

    // Check for template or example buttons
    cy.get('[data-testid="script-templates-button"], [data-testid="script-examples-button"]')
      .should('exist')
      .first()
      .click()

    // Should show template options
    cy.get('[data-testid="template-option"]')
      .should('exist')
      .first()
      .click()

    // Template should be inserted into editor
    cy.get('.monaco-editor')
      .should('contain.text', /import|def|print/)
  })
})