-- Task #2: Filtering and Sorting Queries

-- 1. Filter tasks by status

SELECT t.id, t.title, t.status, t.priority,
       t.due_date, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.status = 'To Do'
ORDER BY t.due_date ASC;


-- 2. Filter and sort by priority

SELECT t.id, t.title, t.priority, t.status,
       t.due_date, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.priority IN ('High', 'Medium')
ORDER BY
    CASE t.priority
        WHEN 'High' THEN 1
        WHEN 'Medium' THEN 2
        ELSE 3
    END,
    t.due_date ASC;


-- 3. Filter overdue tasks by due date

SELECT t.id, t.title, t.due_date,
       t.status, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.due_date < CURRENT_DATE
  AND t.status <> 'Completed'
ORDER BY t.due_date ASC;


-- 4. Filter tasks by assigned user

SELECT t.id, t.title, t.status,
       t.priority, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE u.email = 'robyn@example.com'
ORDER BY t.due_date ASC;


-- 5. Sort all tasks by assigned user's name

SELECT t.id, t.title, t.priority,
       t.due_date, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
ORDER BY u.name ASC, t.due_date ASC;
