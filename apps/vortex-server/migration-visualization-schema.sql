-- Migration script to update the visualizations table for new schema
-- Run this against your database to add the new columns
-- Note: Syntax may vary by database (SQLite, PostgreSQL, MySQL, etc.)

-- For SQLite (if using SQLite):
-- Add new columns 
ALTER TABLE visualizations ADD COLUMN version INTEGER DEFAULT 1;
ALTER TABLE visualizations ADD COLUMN frozenFromVisualizationId INTEGER;

-- For PostgreSQL (if using PostgreSQL):
-- ALTER TABLE visualizations ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1;
-- ALTER TABLE visualizations ADD COLUMN IF NOT EXISTS frozenFromVisualizationId INTEGER;

-- For existing records, make sure they have default values
UPDATE visualizations 
SET version = 1 
WHERE version IS NULL;

-- Drop the old many-to-many relationship table if it exists
DROP TABLE IF EXISTS visualization_datasets;

-- Verify the update worked
-- SELECT id, name, version, frozenFromVisualizationId FROM visualizations LIMIT 5;
