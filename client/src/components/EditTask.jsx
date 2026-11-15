import { useState, useEffect } from 'react'

// Form component to edit and update an existing task via the Express backend API
function EditTask({ task, users = [], onTaskUpdated, onCancel }) {
  const initialDate = task?.due_date ? String(task.due_date).slice(0, 10) : (task?.dueDate || '')
  const initialUser = task?.assigned_user_id ? String(task.assigned_user_id) : (task?.assignedUser || '')

  const [title, setTitle] = useState(task?.title || '')
  const [description, setDescription] = useState(task?.description || '')
  const [dueDate, setDueDate] = useState(initialDate)
  const [priority, setPriority] = useState(task?.priority || 'Medium')
  const [status, setStatus] = useState(task?.status || 'To Do')
  const [assignedUser, setAssignedUser] = useState(initialUser)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Synchronize form fields if the selected task prop changes
  useEffect(() => {
    if (task) {
      setTitle(task.title || '')
      setDescription(task.description || '')
      setDueDate(task.due_date ? String(task.due_date).slice(0, 10) : (task.dueDate || ''))
      setPriority(task.priority || 'Medium')
      setStatus(task.status || 'To Do')
      setAssignedUser(task.assigned_user_id ? String(task.assigned_user_id) : (task.assignedUser || ''))
    }
  }, [task])

  // Validate inputs and submit updated task fields to the backend
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!task?.id) {
      setError('Cannot update a task without a valid ID.')
      return
    }
    if (!title.trim()) {
      setError('Task title is required.')
      return
    }
    if (!dueDate) {
      setError('A valid due date is required.')
      return
    }

    setSubmitting(true)
    try {
      await onTaskUpdated(task.id, {
        title: title.trim(),
        description: description.trim(),
        due_date: dueDate,
        priority,
        status,
        assigned_user_id: Number(assignedUser) || assignedUser,
      })
    } catch (err) {
      setError(err.message || 'Failed to update task.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="create-task">
      <h2>Edit Task</h2>

      <form onSubmit={handleSubmit}>
        {error && <p className="error-message">{error}</p>}

        <label>Title</label>
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />

        <label>Description</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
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
            required
          />
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : 'Save Changes'}
        </button>
        {onCancel && (
          <button type="button" className="secondary-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
    </section>
  )
}

export default EditTask
