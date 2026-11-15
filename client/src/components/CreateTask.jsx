import { useState, useEffect } from 'react'

// Form component to create a new task via the Express backend API
function CreateTask({ users = [], onTaskCreated }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [status, setStatus] = useState('To Do')
  const [assignedUser, setAssignedUser] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Default the assigned user selection once the users list loads
  useEffect(() => {
    if (!assignedUser && users.length > 0) {
      setAssignedUser(String(users[0].id))
    }
  }, [users, assignedUser])

  // Validate inputs and submit new task payload to the backend
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('Task title is required.')
      return
    }
    if (!dueDate) {
      setError('A valid due date is required.')
      return
    }
    if (!assignedUser) {
      setError('Please select a user to assign this task.')
      return
    }

    setSubmitting(true)
    try {
      await onTaskCreated({
        title: title.trim(),
        description: description.trim(),
        due_date: dueDate,
        priority,
        status,
        assigned_user_id: Number(assignedUser) || assignedUser,
      })
    } catch (err) {
      setError(err.message || 'Failed to create task.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="create-task">
      <h2>Create Task</h2>

      <form onSubmit={handleSubmit}>
        {error && <p className="error-message">{error}</p>}

        <label>Title</label>
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Enter task title"
          required
        />

        <label>Description</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Enter task description"
        />

        <label>Due Date</label>
        <input
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          required
        />

        <label>Priority</label>
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
        >
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>

        <label>Status</label>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option>To Do</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>

        <label>Assign To</label>
        {users.length > 0 ? (
          <select
            value={assignedUser}
            onChange={(event) => setAssignedUser(event.target.value)}
            required
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={assignedUser}
            onChange={(event) => setAssignedUser(event.target.value)}
            placeholder="Enter user"
            required
          />
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create Task'}
        </button>
      </form>
    </section>
  )
}

export default CreateTask
