// Allowed task field values
const VALID_PRIORITIES = ['Low', 'Medium', 'High'];
const VALID_STATUSES = ['To Do', 'In Progress', 'Completed'];
const VALID_DUE_STATUSES = ['overdue', 'upcoming'];
const VALID_SORT_ORDERS = ['asc', 'desc'];

// Build an Error object with an HTTP status code
const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Parse and verify a positive 32-bit integer ID parameter
const parsePositiveInt = (value) => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 && num <= 2147483647 ? num : null;
};

// Verify a date string is a real calendar date
const isValidDateInput = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed === '' || /^\d+$/.test(trimmed)) return false;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]);
    const day = Number(isoDateMatch[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }

  return !isNaN(Date.parse(trimmed));
};

// Map and validate sort query options into a safe ORDER BY clause
const buildTaskOrderBy = (sortBy, sortOrder) => {
  const rawOrder = sortOrder !== undefined && String(sortOrder).trim() !== ''
    ? String(sortOrder).trim().toLowerCase()
    : 'asc';

  if (!VALID_SORT_ORDERS.includes(rawOrder)) {
    throw createHttpError(`Invalid sort order. Allowed values: ${VALID_SORT_ORDERS.join(', ')}.`, 400);
  }

  const direction = rawOrder.toUpperCase();
  const rawSort = sortBy !== undefined ? String(sortBy).trim() : '';

  if (rawSort === '') {
    return `t.id ${direction}`;
  }

  switch (rawSort) {
    case 'dueDate':
    case 'due_date':
      return `t.due_date ${direction}, t.id ASC`;
    case 'priority':
      return `CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ${direction}, t.due_date ASC, t.id ASC`;
    case 'assignedUser':
    case 'assigned_user':
    case 'assigned_to':
      return `LOWER(u.name) ${direction}, t.due_date ASC, t.id ASC`;
    case 'status':
      return `CASE t.status WHEN 'To Do' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END ${direction}, t.due_date ASC, t.id ASC`;
    case 'title':
      return `LOWER(t.title) ${direction}, t.id ASC`;
    case 'created_at':
    case 'createdAt':
      return `t.created_at ${direction}, t.id ASC`;
    case 'id':
      return `t.id ${direction}`;
    default:
      throw createHttpError(
        'Invalid sort option. Allowed values: dueDate, priority, assignedUser, status, title, created_at, id.',
        400
      );
  }
};

// Convert a numeric progress value (0-100) into a task status
const mapProgressToStatus = (progress) => {
  if (
    (typeof progress !== 'number' && typeof progress !== 'string') ||
    (typeof progress === 'string' && progress.trim() === '')
  ) {
    throw createHttpError('Progress must be a whole number between 0 and 100.', 400);
  }
  const num = Number(progress);
  if (!Number.isInteger(num) || num < 0 || num > 100) {
    throw createHttpError('Progress must be a whole number between 0 and 100.', 400);
  }
  if (num === 0) return 'To Do';
  if (num === 100) return 'Completed';
  return 'In Progress';
};

module.exports = {
  VALID_PRIORITIES,
  VALID_STATUSES,
  VALID_DUE_STATUSES,
  VALID_SORT_ORDERS,
  createHttpError,
  parsePositiveInt,
  isValidDateInput,
  buildTaskOrderBy,
  mapProgressToStatus,
};
