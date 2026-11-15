const API_BASE = import.meta.env.VITE_API_URL || '/api'

// Parse JSON response and throw descriptive error on failed HTTP status
async function handleResponse(response) {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`)
  }
  return payload
}

// Fetch all tasks from the Express backend
export async function fetchTasks() {
  const response = await fetch(`${API_BASE}/tasks`)
  const result = await handleResponse(response)
  return result.data || []
}

// Fetch all users from the Express backend
export async function fetchUsers() {
  const response = await fetch(`${API_BASE}/users`)
  const result = await handleResponse(response)
  return result.data || []
}

// Create a new task via POST request
export async function createTask(taskData) {
  const response = await fetch(`${API_BASE}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  })
  const result = await handleResponse(response)
  return result.data
}

// Update an existing task via PUT request
export async function updateTask(id, taskData) {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(taskData),
  })
  const result = await handleResponse(response)
  return result.data
}

// Delete a task by ID via DELETE request
export async function deleteTask(id) {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'DELETE',
  })
  return handleResponse(response)
}
