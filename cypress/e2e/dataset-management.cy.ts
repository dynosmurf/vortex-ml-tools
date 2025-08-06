describe('Dataset Management Tests', () => {
  beforeEach(() => {
    cy.visit('/')
  })

  it('should display available datasets', () => {
    cy.goToDatasets()
    
    // Verify we're on the datasets page
    cy.url().should('include', '/datasets')
    cy.get('h2').should('contain', 'Datasets')

    // Check if dataset list loads
    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')
  })

  it('should show dataset details when clicked', () => {
    cy.goToDatasets()

    // Wait for datasets to load
    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    // Click on the first dataset if any exist
    cy.get('[data-testid="dataset-item"]').then($datasets => {
      if ($datasets.length > 0) {
        cy.get('[data-testid="dataset-item"]')
          .first()
          .click()

        // Verify dataset preview loads
        cy.get('[data-testid="dataset-preview"]', { timeout: 10000 })
          .should('be.visible')

        // Check for dataset metadata
        cy.get('[data-testid="dataset-metadata"]')
          .should('be.visible')
          .should('contain', /rows|columns|size/)
      }
    })
  })

  it('should filter datasets by type', () => {
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    // Test filter functionality if available
    cy.get('[data-testid="dataset-filter"]').then($filter => {
      if ($filter.length > 0) {
        cy.get('[data-testid="dataset-filter"]')
          .select('csv')

        cy.get('[data-testid="dataset-item"]').each($item => {
          cy.wrap($item).should('contain', '.csv')
        })
      }
    })
  })

  it('should search datasets by name', () => {
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    // Test search functionality
    cy.get('[data-testid="dataset-search"]').then($search => {
      if ($search.length > 0) {
        cy.get('[data-testid="dataset-search"]')
          .type('test')

        // Verify filtered results
        cy.get('[data-testid="dataset-item"]').should($items => {
          if ($items.length > 0) {
            $items.each((_, item) => {
              expect(item.textContent?.toLowerCase()).to.include('test')
            })
          }
        })
      }
    })
  })

  it('should handle dataset preview for different formats', () => {
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    // Test CSV preview
    cy.get('[data-testid="dataset-item"]').then($datasets => {
      if ($datasets.length > 0) {
        // Look for CSV dataset
        cy.get('[data-testid="dataset-item"]')
          .contains('.csv')
          .first()
          .click()

        cy.get('[data-testid="dataset-preview"]', { timeout: 10000 })
          .should('be.visible')

        // Should show table format for CSV
        cy.get('[data-testid="dataset-table"]')
          .should('be.visible')

        // Should have column headers
        cy.get('[data-testid="dataset-table"] th')
          .should('exist')
      }
    })
  })

  it('should show dataset statistics', () => {
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    cy.get('[data-testid="dataset-item"]').then($datasets => {
      if ($datasets.length > 0) {
        cy.get('[data-testid="dataset-item"]')
          .first()
          .click()

        // Check for statistics panel
        cy.get('[data-testid="dataset-statistics"]', { timeout: 10000 })
          .should('be.visible')
          .should('contain', /rows|columns|memory|type/)
      }
    })
  })

  it('should download dataset', () => {
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    cy.get('[data-testid="dataset-item"]').then($datasets => {
      if ($datasets.length > 0) {
        cy.get('[data-testid="dataset-item"]')
          .first()
          .click()

        // Check for download button
        cy.get('[data-testid="download-dataset-button"]')
          .should('be.visible')
          .should('not.be.disabled')

        // Note: We don't actually trigger download in the test
        // as it would cause file download which is hard to verify
      }
    })
  })

  it('should handle empty dataset state', () => {
    // Create a scenario where no datasets exist
    // This might require database setup or mocking
    cy.goToDatasets()

    // If no datasets exist, should show empty state
    cy.get('[data-testid="dataset-list"]', { timeout: 10000 })
      .should('be.visible')

    cy.get('[data-testid="dataset-item"]').then($datasets => {
      if ($datasets.length === 0) {
        cy.get('[data-testid="empty-datasets-message"]')
          .should('be.visible')
          .should('contain', /no datasets|empty/)
      }
    })
  })

  it('should integrate with task execution results', () => {
    // This test verifies that datasets created by tasks appear in the dataset list
    const taskName = `Dataset Integration Test ${Date.now()}`
    
    // First create and execute a task that generates a dataset
    cy.goToTasks()
    cy.createTask(taskName, 'Task that creates a dataset')

    const datasetScript = `
import pandas as pd

# Create a test dataset
data = {
    'test_id': [1, 2, 3],
    'test_value': ['A', 'B', 'C'],
    'test_score': [10, 20, 30]
}

df = pd.DataFrame(data)
df.to_csv('integration_test_dataset.csv', index=False)

print(f"Created dataset with {len(df)} rows")
`.trim()

    cy.addTaskScript(datasetScript)

    // Execute the task
    cy.get('[data-testid="execute-task-button"]').click()
    cy.waitForTaskExecution(taskName)

    // Now go to datasets and verify the new dataset appears
    cy.goToDatasets()

    cy.get('[data-testid="dataset-list"]', { timeout: 15000 })
      .should('be.visible')
      .should('contain', 'integration_test_dataset.csv')
  })
})