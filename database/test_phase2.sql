-- Task #11: Phase 2 Database Testing

BEGIN;

-- temporary tasks 
INSERT INTO tasks (
    title, due_date, priority, status, assigned_user_id
)
VALUES
    (
        'Phase 2 Test: Design Homepage',
        CURRENT_DATE - 1,
        'High',
        'To Do',
        (SELECT id FROM users
         WHERE email = 'robyn@example.com')
    ),
    (
        'Phase 2 Test: Set Up Backend',
        CURRENT_DATE + 3,
        'Medium',
        'In Progress',
        (SELECT id FROM users
         WHERE email = 'anthony@example.com')
    ),
    (
        'Phase 2 Test: Test Application',
        CURRENT_DATE - 2,
        'Low',
        'Completed',
        (SELECT id FROM users
         WHERE email = 'jaden@example.com')
    );


-- test 1: by status, priority and due date

SELECT title, status, priority, due_date
FROM tasks
WHERE title LIKE 'Phase 2 Test:%'
    AND status = 'To Do'
    AND priority = 'High'
    AND due_date < CURRENT_DATE;


-- test 2: sort by due date

SELECT title, due_date
FROM tasks
WHERE title LIKE 'Phase 2 Test:%'
ORDER BY due_date ASC;


-- test 3: sort by priority

SELECT title, priority
FROM tasks
WHERE title LIKE 'Phase 2 Test:%'
ORDER BY CASE priority
    WHEN 'High' THEN 1
    WHEN 'Medium' THEN 2
    ELSE 3
END;


-- test 4: verify task assignments

SELECT t.title, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.title LIKE 'Phase 2 Test:%'
ORDER BY u.name ASC;


-- test 5: filter by assigned user

SELECT t.title, u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.title LIKE 'Phase 2 Test:%'
    AND u.email = 'robyn@example.com';


-- test 6: verify dashboard calculations

SELECT
    COUNT(*) AS total_tasks,

    COUNT(*) FILTER (
        WHERE status = 'Completed'
    ) AS completed_tasks,

    COUNT(*) FILTER (
        WHERE due_date < CURRENT_DATE
        AND status <> 'Completed'
    ) AS overdue_tasks,

    COUNT(*) FILTER (
        WHERE due_date BETWEEN CURRENT_DATE
        AND CURRENT_DATE + 7
        AND status <> 'Completed'
    ) AS upcoming_tasks

FROM tasks
WHERE title LIKE 'Phase 2 Test:%';


-- test 7: verify individual user statistics

SELECT
    u.name,
    COUNT(t.id) AS assigned_tasks,
    COUNT(t.id) FILTER (
        WHERE t.status = 'Completed'
    ) AS completed_tasks,
    COUNT(t.id) FILTER (
        WHERE t.due_date < CURRENT_DATE
        AND t.status <> 'Completed'
    ) AS overdue_tasks
FROM users u
LEFT JOIN tasks t ON u.id = t.assigned_user_id
    AND t.title LIKE 'Phase 2 Test:%'
WHERE u.email IN (
    'jaden@example.com',
    'robyn@example.com',
    'anthony@example.com'
)
GROUP BY u.id, u.name
ORDER BY u.name;


--undo temporary test changes

ROLLBACK;
