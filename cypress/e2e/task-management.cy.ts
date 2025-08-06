describe('Task Management Tests', () => {
  beforeEach(() => {
    cy.visit('/')
    cy.goToTasks()
  })

  it('should create a new task successfully', () => {
    const taskName = `New Task ${Date.now()}`
    const taskDescription = 'Test task creation functionality'

    // Click new task button
    cy.get('[data-testid="new-task-button"]')
      .should('be.visible')
      .click()

    // Fill in task details
    cy.get('[data-testid="task-name-input"]')
      .should('be.visible')
      .type(taskName)

    cy.get('[data-testid="task-description-input"]')
      .should('be.visible')
      .type(taskDescription)

    // Save task
    cy.get('[data-testid="save-task-button"]')
      .should('be.visible')
      .click()

    // Verify task appears in list
    cy.get('[data-testid="task-list"]', { timeout: 10000 })
      .should('contain', taskName)

    // Verify task editor loads
    cy.get('[data-testid="task-editor"]')
      .should('be.visible')
  })

  it('should edit task details', () => {
    const originalName = `Original Task ${Date.now()}`
    const updatedName = `Updated Task ${Date.now()}`

    // Create a task first
    cy.createTask(originalName, 'Original description')

    // Edit task details
    cy.get('[data-testid="details-tab"]')
      .should('be.visible')
      .click()

    cy.get('[data-testid="task-name-input"]')
      .should('be.visible')
      .clear()
      .type(updatedName)

    cy.get('[data-testid="save-task-button"]')
      .should('be.visible')
      .click()

    // Verify changes are saved
    cy.get('[data-testid="task-name-display"]')
      .should('contain', updatedName)

    cy.get('[data-testid="task-list"]')
      .should('contain', updatedName)
      .should('not.contain', originalName)
  })

  it('should delete a task', () => {
    const taskName = `Task to Delete ${Date.now()}`

    // Create a task
    cy.createTask(taskName, 'This task will be deleted')

    // Delete the task
    cy.get('[data-testid="delete-task-button"]')
      .should('be.visible')
      .click()

    // Confirm deletion
    cy.get('[data-testid="confirm-delete-button"]')
      .should('be.visible')
      .click()

    // Verify task is removed from list
    cy.get('[data-testid="task-list"]')
      .should('not.contain', taskName)
  })

  it('should show validation errors for invalid task data', () => {
    // Try to create task without name
    cy.get('[data-testid="new-task-button"]').click()
    
    cy.get('[data-testid="save-task-button"]')
      .should('be.visible')
      .click()

    // Should show validation error
    cy.get('[data-testid="validation-error"]')
      .should('be.visible')
      .should('contain', 'name')
  })

  it('should navigate between task tabs', () => {
    const taskName = `Tab Navigation Test ${Date.now()}`
    
    cy.createTask(taskName, 'Testing tab navigation')

    // Test each tab
    const tabs = ['details', 'inputs', 'script', 'runs']
    
    tabs.forEach(tab => {
      cy.get(`[data-testid="${tab}-tab"]`)
        .should('be.visible')
        .click()
      
      cy.get(`[data-testid="${tab}-content"]`)
        .should('be.visible')
    })
  })

  it('should filter tasks by search', () => {
    const task1Name = `Searchable Task A ${Date.now()}`
    const task2Name = `Searchable Task B ${Date.now()}`

    // Create multiple tasks
    cy.createTask(task1Name, 'First searchable task')
    
    cy.get('[data-testid="new-task-button"]').click()
    cy.createTask(task2Name, 'Second searchable task')

    // Test search functionality
    cy.get('[data-testid="task-search-input"]')
      .should('be.visible')
      .type('Task A')

    cy.get('[data-testid="task-list"]')
      .should('contain', task1Name)
      .should('not.contain', task2Name)

    // Clear search
    cy.get('[data-testid="task-search-input"]')
      .clear()

    cy.get('[data-testid="task-list"]')
      .should('contain', task1Name)
      .should('contain', task2Name)
  })
})