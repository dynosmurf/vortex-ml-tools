// Simple validation test to verify Cypress setup
describe('Cypress Setup Validation', () => {
  it('should be able to visit the application', () => {
    // This test validates that:
    // 1. Cypress can connect to the application
    // 2. The application loads successfully
    // 3. Basic DOM elements are accessible
    
    cy.visit('/')
    
    // Check if the app header loads (this will fail if the workflow is broken)
    cy.get('[data-testid="app-header"]', { timeout: 10000 })
      .should('be.visible')
      .should('contain', 'Vortex ML')
    
    // Test navigation to key pages
    cy.contains('Tasks').should('be.visible')
    cy.contains('Datasets').should('be.visible')
    cy.contains('Visualizations').should('be.visible')
    
    cy.log('✅ Cypress setup is working correctly!')
  })
  
  it('should verify all test IDs are present', () => {
    cy.visit('/tasks')
    
    // Verify key test IDs exist (will help identify missing elements)
    const requiredTestIds = [
      'new-task-button',
      'task-list'
    ]
    
    requiredTestIds.forEach(testId => {
      cy.get(`[data-testid="${testId}"]`, { timeout: 5000 })
        .should('exist')
    })
    
    cy.log('✅ Required test IDs are present!')
  })
})