const API_BASE = import.meta.env.VITE_API_URL || '/api'

// Parse JSON response and throw an error on failed status
async function handleResponse(response) {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`)
  }
  return payload
}

// Fetch tasks with optional filter and sort options
export async function fetchTasks(filters = {}) {
  const params = new URLSearchParams()

  if (filters.status && filters.status !== 'All') {
    params.set('status', filters.status)
  }
  if (filters.priority && filters.priority !== 'All') {
    params.set('priority', filters.priority)
  }
  if (filters.dueDate) {
    params.set('due_date', filters.dueDate)
  }
  if (filters.dueStatus && filters.dueStatus !== 'All') {
    params.set('due_status', filters.dueStatus)
  }
  if (filters.assignedUserId && filters.assignedUserId !== 'All') {
    params.set('assigned_user_id', filters.assignedUserId)
  }
  if (filters.search) {
    params.set('search', filters.search)
  }
  if (filters.sortBy) {
    params.set('sortBy', filters.sortBy)
  }
  if (filters.sortOrder) {
    params.set('sortOrder', filters.sortOrder)
  }

  const query = params.toString()
  const url = query ? `${API_BASE}/tasks?${query}` : `${API_BASE}/tasks`
  const response = await fetch(url)
  const result = await handleResponse(response)
  return result.data || []
}

// Fetch dashboard task summary stats
export async function fetchTaskStats() {
  const response = await fetch(`${API_BASE}/tasks/stats`)
  const result = await handleResponse(response)
  return result.data || { total: 0, todo: 0, in_progress: 0, completed: 0, overdue: 0, upcoming: 0 }
}

// Fetch all users from the Express backend
export async function fetchUsers() {
  const response = await fetch(`${API_BASE}/users`)
  const result = await handleResponse(response)
  return result.data || []
}

// Create a new task
export async function createTask(taskData) {
  const response = await fetch(`${API_BASE}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  })
  const result = await handleResponse(response)
  return result.data
}

// Update an existing task
export async function updateTask(id, taskData) {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  })
  const result = await handleResponse(response)
  return result.data
}

// Assign a task to a user
export async function assignTask(id, assignedUserId) {
  const response = await fetch(`${API_BASE}/tasks/${id}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assigned_user_id: assignedUserId }),
  })
  const result = await handleResponse(response)
  return result.data
}

// Update a task's status
export async function updateTaskStatus(id, status) {
  const response = await fetch(`${API_BASE}/tasks/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  })
  const result = await handleResponse(response)
  return result.data
}

// Delete a task by ID
export async function deleteTask(id) {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'DELETE',
  })
  return handleResponse(response)
}
