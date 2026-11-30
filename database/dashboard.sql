-- Task #8: Dashboard Analytics

-- overall task statistics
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

FROM tasks;


-- task statistics for each team member
SELECT
    u.name AS team_member,

    COUNT(t.id) AS assigned_tasks,

    COUNT(t.id) FILTER (
        WHERE t.status = 'Completed'
    ) AS completed_tasks,

    COUNT(t.id) FILTER (
        WHERE t.due_date < CURRENT_DATE
        AND t.status <> 'Completed'
    ) AS overdue_tasks,

    COALESCE(
        ROUND(
            100.0 * COUNT(t.id) FILTER (
                WHERE t.status = 'Completed'
            ) / NULLIF(COUNT(t.id), 0), 1
        ), 0
    ) AS completion_rate

FROM users u
LEFT JOIN tasks t ON u.id = t.assigned_user_id
GROUP BY u.id, u.name
ORDER BY u.name;


-- list upcoming deadlines
SELECT
    t.title,
    t.due_date,
    t.priority,
    t.status,
    u.name AS assigned_to
FROM tasks t
JOIN users u ON t.assigned_user_id = u.id
WHERE t.due_date BETWEEN CURRENT_DATE
    AND CURRENT_DATE + 7
    AND t.status <> 'Completed'
ORDER BY t.due_date ASC;
