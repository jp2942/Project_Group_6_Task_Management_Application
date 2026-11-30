-- Task #14: Final Data Accuracy Verification

BEGIN;

-- temporary copy of the homepage task
INSERT INTO tasks (
    title, description, due_date, priority,
    status, assigned_user_id
)
VALUES (
    'Accuracy Test: Design Homepage',
    'Create the initial React homepage',
    CURRENT_DATE + 7,
    'High',
    'To Do',
    (SELECT id FROM users
     WHERE email = 'robyn@example.com')
)
RETURNING *;


-- 1: edit task information
UPDATE tasks
SET description = 'Update the React homepage layout',
    priority = 'Medium',
    due_date = CURRENT_DATE + 5
WHERE title = 'Accuracy Test: Design Homepage'
RETURNING *;


-- 2: reassign the task from Robyn to Anthony
UPDATE tasks
SET assigned_user_id = (
    SELECT id FROM users
    WHERE email = 'anthony@example.com'
)
WHERE title = 'Accuracy Test: Design Homepage'
RETURNING *;


-- 3: change the completion status
UPDATE tasks
SET status = 'Completed'
WHERE title = 'Accuracy Test: Design Homepage'
RETURNING *;


-- 4: verify all changes
SELECT
    t.title,
    t.description,
    t.due_date,
    t.priority,
    t.status,
    u.name AS assigned_to,
    t.updated_at
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.title = 'Accuracy Test: Design Homepage';


-- 5: delete the temporary task
DELETE FROM tasks
WHERE title = 'Accuracy Test: Design Homepage'
RETURNING *;


-- 6: confirm the task was deleted
SELECT *
FROM tasks
WHERE title = 'Accuracy Test: Design Homepage';


-- undo changes
ROLLBACK;
