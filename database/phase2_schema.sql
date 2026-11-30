-- Task #5: Update database fields for progress tracking

-- add a timestamp for when a task was last updated
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ
NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- update the timestamp whenever a task is changed
CREATE OR REPLACE FUNCTION update_task_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- create a trigger to run the function automatically
DROP TRIGGER IF EXISTS task_updated_at ON tasks;

CREATE TRIGGER task_updated_at
BEFORE UPDATE ON tasks
FOR EACH ROW
EXECUTE FUNCTION update_task_timestamp();