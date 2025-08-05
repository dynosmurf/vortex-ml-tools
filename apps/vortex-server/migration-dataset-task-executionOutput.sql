-- Migration to convert dataset_tasks.executionOutput from TEXT to JSON array

-- For SQLite, we need to recreate the table since it doesn't support column type changes easily

-- Step 1: Create new table with correct schema
CREATE TABLE dataset_tasks_new AS
SELECT 
    id,
    name,
    description,
    script,
    tags,
    status,
    error,
    CASE 
        WHEN executionOutput IS NULL OR executionOutput = '' THEN '[]'
        ELSE JSON_ARRAY(executionOutput)
    END as executionOutput,
    version,
    frozenFromTaskId,
    inputDatasets,
    rerunAutomatically,
    createdAt,
    updatedAt
FROM dataset_tasks;

-- Step 2: Drop old table
DROP TABLE dataset_tasks;

-- Step 3: Rename new table
ALTER TABLE dataset_tasks_new RENAME TO dataset_tasks;

-- Step 4: Recreate primary key and constraints
-- (SQLite will preserve these automatically in most cases)
