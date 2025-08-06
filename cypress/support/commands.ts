// ***********************************************
// This example commands.ts shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************

// Custom commands for the Vortex ML app
declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Navigate to the Tasks page
       * @example cy.goToTasks()
       */
      goToTasks(): Chainable<void>
      
      /**
       * Navigate to the Datasets page
       * @example cy.goToDatasets()
       */
      goToDatasets(): Chainable<void>
      
      /**
       * Navigate to the Visualizations page  
       * @example cy.goToVisualizations()
       */
      goToVisualizations(): Chainable<void>
      
      /**
       * Create a new task with the given name and description
       * @param name - Task name
       * @param description - Task description
       * @example cy.createTask('Test Task', 'A test task')
       */
      createTask(name: string, description?: string): Chainable<void>
      
      /**
       * Wait for task execution to complete
       * @param taskName - Name of the task to wait for
       * @example cy.waitForTaskExecution('Test Task')
       */
      waitForTaskExecution(taskName: string): Chainable<void>
      
      /**
       * Add Python script to a task
       * @param script - Python script content
       * @example cy.addTaskScript('print("Hello World")')
       */
      addTaskScript(script: string): Chainable<void>
    }
  }
}

// Navigation commands
Cypress.Commands.add('goToTasks', () => {
  cy.visit('/tasks')
})

Cypress.Commands.add('goToDatasets', () => {
  cy.visit('/datasets')
})

Cypress.Commands.add('goToVisualizations', () => {
  cy.visit('/visualizations')
})

// Task management commands
Cypress.Commands.add('createTask', (name: string, description?: string) => {
  // Click "New Task" button
  cy.get('[data-testid="new-task-button"]', { timeout: 10000 })
    .should('be.visible')
    .click()
  
  // Fill in task name
  cy.get('[data-testid="task-name-input"]', { timeout: 10000 })
    .should('be.visible')
    .clear()
    .type(name)
  
  // Fill in description if provided
  if (description) {
    cy.get('[data-testid="task-description-input"]')
      .should('be.visible')
      .clear()
      .type(description)
  }
  
  // Save the task
  cy.get('[data-testid="save-task-button"]')
    .should('be.visible')
    .click()
  
  // Wait for task to be created and editor to load
  cy.get('[data-testid="task-editor"]', { timeout: 10000 })
    .should('be.visible')
})

Cypress.Commands.add('addTaskScript', (script: string) => {
  // Navigate to script tab
  cy.get('[data-testid="script-tab"]')
    .should('be.visible')
    .click()
  
  // Wait for Monaco editor to load
  cy.get('.monaco-editor', { timeout: 15000 })
    .should('be.visible')
  
  // Clear existing content and add new script
  cy.get('.monaco-editor textarea')
    .focus()
    .clear({ force: true })
    .type(script, { force: true, delay: 10 })
  
  // Save the script
  cy.get('[data-testid="save-script-button"]')
    .should('be.visible')
    .click()
})

Cypress.Commands.add('waitForTaskExecution', (taskName: string) => {
  // Wait for execution to complete (status changes from "executing")
  cy.get(`[data-testid="task-card-${taskName}"] [data-testid="task-status"]`, { timeout: 30000 })
    .should('not.contain', 'executing')
    .should('contain', /completed|error/)
})

export {}