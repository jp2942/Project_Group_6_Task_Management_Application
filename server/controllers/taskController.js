const db = require('../config/db');
const {
  VALID_PRIORITIES,
  VALID_STATUSES,
  VALID_DUE_STATUSES,
  createHttpError,
  parsePositiveInt,
  isValidDateInput,
  buildTaskOrderBy,
  mapProgressToStatus,
} = require('../utils/validation');

// Shared SELECT query joining tasks with assigned user details
const TASK_WITH_USER_SELECT = `
  SELECT t.id, t.title, t.description, t.due_date, t.priority, t.status,
         CASE t.status
           WHEN 'Completed' THEN 100
           WHEN 'In Progress' THEN 50
           ELSE 0
         END AS progress,
         t.assigned_user_id, t.created_at,
         u.name AS assigned_to, u.name AS assigned_user_name, u.email AS assigned_user_email
  FROM tasks t
  JOIN users u ON t.assigned_user_id = u.id
`;

// Fetch a single joined task record by ID
const fetchTaskWithUser = async (id) => {
  const { rows } = await db.query(`${TASK_WITH_USER_SELECT} WHERE t.id = $1`, [id]);
  return rows[0] || null;
};

// Resolve a user reference by numeric ID, name, or email in the users table
const resolveUserId = async (userRef) => {
  const numericId = parsePositiveInt(userRef);
  if (numericId) {
    const { rows } = await db.query('SELECT id FROM users WHERE id = $1', [numericId]);
    if (rows.length === 0) {
      throw createHttpError(`Assigned user with ID ${numericId} does not exist.`, 400);
    }
    return rows[0].id;
  }

  if (typeof userRef === 'string' && userRef.trim() !== '') {
    const { rows } = await db.query(
      'SELECT id FROM users WHERE LOWER(name) = LOWER($1) OR LOWER(email) = LOWER($1)',
      [userRef.trim()]
    );
    if (rows.length === 0) {
      throw createHttpError(`Assigned user '${userRef.trim()}' does not exist.`, 400);
    }
    return rows[0].id;
  }

  throw createHttpError('A valid assigned user is required.', 400);
};

// Validate task fields for creation and updates
const validateTaskPayload = (body, { isUpdate = false } = {}) => {
  const { title, description, priority, status, progress } = body || {};
  const dueDate = body?.due_date !== undefined ? body.due_date : body?.dueDate;
  const userRef = body?.assigned_user_id !== undefined ? body.assigned_user_id : body?.assignedUser;

  if (isUpdate && title === undefined && description === undefined && dueDate === undefined &&
      priority === undefined && status === undefined && progress === undefined && userRef === undefined) {
    throw createHttpError('At least one task field is required to update.', 400);
  }

  if (!isUpdate || title !== undefined) {
    if (typeof title !== 'string' || title.trim() === '') {
      throw createHttpError('Task title is required.', 400);
    }
    if (title.trim().length > 200) {
      throw createHttpError('Task title cannot exceed 200 characters.', 400);
    }
  }

  if (!isUpdate || dueDate !== undefined) {
    if (!isValidDateInput(dueDate)) {
      throw createHttpError('A valid due date is required.', 400);
    }
  }

  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    throw createHttpError(`Invalid priority. Allowed values: ${VALID_PRIORITIES.join(', ')}.`, 400);
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    throw createHttpError(`Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}.`, 400);
  }

  if (progress !== undefined) {
    const mappedStatus = mapProgressToStatus(progress);
    if (status !== undefined && status !== mappedStatus) {
      throw createHttpError('Status and progress values do not match.', 400);
    }
  }

  if (!isUpdate && (userRef === undefined || userRef === null || String(userRef).trim() === '')) {
    throw createHttpError('A valid assigned user ID is required.', 400);
  }
};

// Fetch tasks with filter and sort options
const getAllTasks = async (req, res, next) => {
  try {
    const {
      status,
      priority,
      assigned_user_id,
      search,
    } = req.query;

    const dueDate = req.query.due_date !== undefined ? req.query.due_date : req.query.dueDate;
    const dueStatus = req.query.due_status !== undefined ? req.query.due_status : req.query.dueStatus;
    const assignedUser = req.query.assigned_user !== undefined ? req.query.assigned_user : req.query.assignedUser;
    const sortBy = req.query.sort_by !== undefined ? req.query.sort_by : req.query.sortBy;
    const sortOrder = req.query.sort_order !== undefined
      ? req.query.sort_order
      : (req.query.sortOrder !== undefined ? req.query.sortOrder : req.query.order);

    const conditions = [];
    const params = [];

    if (status && status !== 'All') {
      if (!VALID_STATUSES.includes(status)) {
        return next(createHttpError(`Invalid status filter. Allowed values: ${VALID_STATUSES.join(', ')}.`, 400));
      }
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }

    if (priority && priority !== 'All') {
      const priorityList = String(priority)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      if (priorityList.length === 0 || priorityList.some((item) => !VALID_PRIORITIES.includes(item))) {
        return next(createHttpError(`Invalid priority filter. Allowed values: ${VALID_PRIORITIES.join(', ')}.`, 400));
      }

      if (priorityList.length === 1) {
        params.push(priorityList[0]);
        conditions.push(`t.priority = $${params.length}`);
      } else {
        params.push(priorityList);
        conditions.push(`t.priority = ANY($${params.length})`);
      }
    }

    if (dueDate !== undefined && String(dueDate).trim() !== '') {
      const cleanDate = String(dueDate).trim();
      if (!isValidDateInput(cleanDate)) {
        return next(createHttpError('Invalid due_date filter. Expected a valid YYYY-MM-DD date.', 400));
      }
      params.push(cleanDate);
      conditions.push(`t.due_date = $${params.length}`);
    }

    if (dueStatus && dueStatus !== 'All') {
      const normalizedDueStatus = String(dueStatus).trim().toLowerCase();
      if (!VALID_DUE_STATUSES.includes(normalizedDueStatus)) {
        return next(createHttpError(`Invalid due_status filter. Allowed values: ${VALID_DUE_STATUSES.join(', ')}.`, 400));
      }
      if (normalizedDueStatus === 'overdue') {
        conditions.push(`t.due_date < CURRENT_DATE AND t.status <> 'Completed'`);
      } else {
        conditions.push(`t.due_date >= CURRENT_DATE AND t.status <> 'Completed'`);
      }
    }

    if (assigned_user_id !== undefined && assigned_user_id !== '' && assigned_user_id !== 'All') {
      const userId = parsePositiveInt(assigned_user_id);
      if (!userId) {
        return next(createHttpError('Invalid assigned_user_id filter.', 400));
      }
      params.push(userId);
      conditions.push(`t.assigned_user_id = $${params.length}`);
    }

    if (assignedUser !== undefined && String(assignedUser).trim() !== '' && assignedUser !== 'All') {
      const cleanUser = String(assignedUser).trim();
      if (cleanUser.length > 255) {
        return next(createHttpError('Assigned user filter cannot exceed 255 characters.', 400));
      }
      const userId = parsePositiveInt(cleanUser);
      if (userId) {
        params.push(userId);
        conditions.push(`t.assigned_user_id = $${params.length}`);
      } else {
        params.push(cleanUser);
        conditions.push(`(LOWER(u.name) = LOWER($${params.length}) OR LOWER(u.email) = LOWER($${params.length}))`);
      }
    }

    if (search && search.trim() !== '') {
      const cleanSearch = search.trim();
      if (cleanSearch.length > 200) {
        return next(createHttpError('Search query cannot exceed 200 characters.', 400));
      }
      params.push(`%${cleanSearch}%`);
      conditions.push(`(t.title ILIKE $${params.length} OR t.description ILIKE $${params.length})`);
    }

    const orderByClause = buildTaskOrderBy(sortBy, sortOrder);
    const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
    const queryText = `${TASK_WITH_USER_SELECT}${whereClause} ORDER BY ${orderByClause}`;

    const { rows } = await db.query(queryText, params);
    res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    next(err);
  }
};

// Return task summary stats for the dashboard
const getTaskStats = async (req, res, next) => {
  try {
    const { assigned_user_id } = req.query;
    const params = [];
    let whereClause = '';

    if (assigned_user_id !== undefined && assigned_user_id !== '' && assigned_user_id !== 'All') {
      const userId = parsePositiveInt(assigned_user_id);
      if (!userId) {
        return next(createHttpError('Invalid assigned_user_id filter.', 400));
      }
      params.push(userId);
      whereClause = ' WHERE assigned_user_id = $1';
    }

    const statsQuery = `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'To Do')::int AS todo,
        COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
        COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed,
        COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status <> 'Completed')::int AS overdue,
        COUNT(*) FILTER (WHERE due_date >= CURRENT_DATE AND status <> 'Completed')::int AS upcoming
      FROM tasks${whereClause}
    `;

    const { rows } = await db.query(statsQuery, params);
    const stats = rows[0];
    const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    res.status(200).json({
      success: true,
      data: {
        ...stats,
        completion_rate: completionRate,
      },
    });
  } catch (err) {
    next(err);
  }
};

// Retrieve a single task by ID
const getTaskById = async (req, res, next) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return next(createHttpError('Invalid task ID.', 400));
    }

    const task = await fetchTaskWithUser(taskId);
    if (!task) {
      return next(createHttpError(`Task with ID ${taskId} not found.`, 404));
    }

    res.status(200).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

// Create a new task with input validation
const createTask = async (req, res, next) => {
  try {
    validateTaskPayload(req.body, { isUpdate: false });

    const { title, description, priority = 'Medium', progress } = req.body;
    const status = req.body.status !== undefined
      ? req.body.status
      : (progress !== undefined ? mapProgressToStatus(progress) : 'To Do');
    const dueDate = req.body.due_date !== undefined ? req.body.due_date : req.body.dueDate;
    const userRef = req.body.assigned_user_id !== undefined ? req.body.assigned_user_id : req.body.assignedUser;
    const userId = await resolveUserId(userRef);

    const insertText = `
      INSERT INTO tasks (title, description, due_date, priority, status, assigned_user_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id
    `;
    const values = [title.trim(), description ? String(description).trim() : null, dueDate, priority, status, userId];
    const { rows } = await db.query(insertText, values);

    const createdTask = await fetchTaskWithUser(rows[0].id);
    res.status(201).json({ success: true, message: 'Task created successfully.', data: createdTask });
  } catch (err) {
    next(err);
  }
};

// Update an existing task with partial or full field updates
const updateTask = async (req, res, next) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return next(createHttpError('Invalid task ID.', 400));
    }

    validateTaskPayload(req.body, { isUpdate: true });

    const existingResult = await db.query('SELECT * FROM tasks WHERE id = $1', [taskId]);
    if (existingResult.rows.length === 0) {
      return next(createHttpError(`Task with ID ${taskId} not found.`, 404));
    }
    const current = existingResult.rows[0];

    const { title, description, priority, status, progress } = req.body;
    const targetStatus = status !== undefined
      ? status
      : (progress !== undefined ? mapProgressToStatus(progress) : current.status);
    const dueDate = req.body.due_date !== undefined ? req.body.due_date : req.body.dueDate;
    const userRef = req.body.assigned_user_id !== undefined ? req.body.assigned_user_id : req.body.assignedUser;
    const targetUserId = userRef !== undefined ? await resolveUserId(userRef) : current.assigned_user_id;

    const updateValues = [
      title !== undefined ? title.trim() : current.title,
      description !== undefined ? (description ? String(description).trim() : null) : current.description,
      dueDate !== undefined ? dueDate : current.due_date,
      priority !== undefined ? priority : current.priority,
      targetStatus,
      targetUserId,
      taskId,
    ];

    const updateQuery = `
      UPDATE tasks
      SET title = $1, description = $2, due_date = $3, priority = $4, status = $5, assigned_user_id = $6
      WHERE id = $7
    `;
    await db.query(updateQuery, updateValues);

    const updatedTask = await fetchTaskWithUser(taskId);
    res.status(200).json({ success: true, message: 'Task updated successfully.', data: updatedTask });
  } catch (err) {
    next(err);
  }
};

// Assign a task to a team member
const assignTask = async (req, res, next) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return next(createHttpError('Invalid task ID.', 400));
    }

    const userRef = req.body?.assigned_user_id !== undefined ? req.body.assigned_user_id : req.body?.assignedUser;
    if (userRef === undefined || userRef === null || String(userRef).trim() === '') {
      return next(createHttpError('A valid assigned user is required.', 400));
    }

    const existing = await db.query('SELECT id FROM tasks WHERE id = $1', [taskId]);
    if (existing.rows.length === 0) {
      return next(createHttpError(`Task with ID ${taskId} not found.`, 404));
    }

    const userId = await resolveUserId(userRef);
    await db.query('UPDATE tasks SET assigned_user_id = $1 WHERE id = $2', [userId, taskId]);

    const updatedTask = await fetchTaskWithUser(taskId);
    res.status(200).json({ success: true, message: 'Task assigned successfully.', data: updatedTask });
  } catch (err) {
    next(err);
  }
};

// Update a task's status or progress
const updateTaskStatus = async (req, res, next) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return next(createHttpError('Invalid task ID.', 400));
    }

    const { status, progress } = req.body || {};
    if (status === undefined && progress === undefined) {
      return next(createHttpError('A valid status or progress value is required.', 400));
    }

    let nextStatus = status;
    if (status !== undefined && !VALID_STATUSES.includes(status)) {
      return next(createHttpError(`Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}.`, 400));
    }

    if (progress !== undefined) {
      const mappedStatus = mapProgressToStatus(progress);
      if (status !== undefined && status !== mappedStatus) {
        return next(createHttpError('Status and progress values do not match.', 400));
      }
      nextStatus = mappedStatus;
    }

    const existing = await db.query('SELECT id FROM tasks WHERE id = $1', [taskId]);
    if (existing.rows.length === 0) {
      return next(createHttpError(`Task with ID ${taskId} not found.`, 404));
    }

    await db.query('UPDATE tasks SET status = $1 WHERE id = $2', [nextStatus, taskId]);

    const updatedTask = await fetchTaskWithUser(taskId);
    res.status(200).json({ success: true, message: 'Task status updated successfully.', data: updatedTask });
  } catch (err) {
    next(err);
  }
};

// Delete a task by ID
const deleteTask = async (req, res, next) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return next(createHttpError('Invalid task ID.', 400));
    }

    const { rows } = await db.query('DELETE FROM tasks WHERE id = $1 RETURNING id, title', [taskId]);
    if (rows.length === 0) {
      return next(createHttpError(`Task with ID ${taskId} not found.`, 404));
    }

    res.status(200).json({ success: true, message: `Task '${rows[0].title}' was deleted successfully.` });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllTasks,
  getTaskStats,
  getTaskById,
  createTask,
  updateTask,
  assignTask,
  updateTaskStatus,
  deleteTask,
};
