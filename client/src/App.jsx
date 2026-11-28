import { useState, useEffect } from 'react'
import CreateTask from './components/CreateTask'
import EditTask from './components/EditTask'
import { fetchTasks, fetchUsers, createTask, updateTask, deleteTask } from './api'
import './App.css'

// Format ISO date string into a readable date display
function formatDueDate(dateStr) {
  if (!dateStr) return 'N/A'
  const dateOnly = String(dateStr).slice(0, 10)
  const [year, month, day] = dateOnly.split('-').map(Number)
  if (!year || !month || !day) return String(dateStr)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

// Main application component connecting pages and forms to the Express API
function App() {
  const [page, setPage] = useState('dashboard')
  const [tasks, setTasks] = useState([])
  const [users, setUsers] = useState([])
  const [selectedTask, setSelectedTask] = useState(null)
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [dueDateFilter, setDueDateFilter] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // Load tasks and users from the Express backend on mount
  useEffect(() => {
    async function loadInitialData() {
      setLoading(true)
      setError('')
      try {
        const [taskData, userData] = await Promise.all([fetchTasks(), fetchUsers()])
        setTasks(taskData)
        setUsers(userData)
      } catch (err) {
        setError(err.message || 'Failed to load data from server.')
      } finally {
        setLoading(false)
      }
    }
    loadInitialData()
  }, [])

  // Switch page and clear transient status banners
  function navigateTo(targetPage) {
    setError('')
    setMessage('')
    setPage(targetPage)
  }

  // Create a task via API and navigate to the tasks list
  async function handleCreateTask(taskData) {
    setError('')
    const created = await createTask(taskData)
    setTasks((prev) => [...prev, created])
    setMessage(`Task "${created.title}" created successfully.`)
    setPage('tasks')
  }

  // Open the edit form for a specific task
  function handleEditClick(task) {
    setError('')
    setMessage('')
    setSelectedTask(task)
    setPage('edit')
  }

  // Update a task via API and return to the tasks list
  async function handleUpdateTask(id, taskData) {
    setError('')
    const updated = await updateTask(id, taskData)
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)))
    setSelectedTask(updated)
    setMessage(`Task "${updated.title}" updated successfully.`)
    setPage('tasks')
  }

  // Delete a task via API and remove it from local state
  async function handleDeleteTask(id) {
    setError('')
    setMessage('')
    try {
      await deleteTask(id)
      setTasks((prev) => prev.filter((t) => t.id !== id))
      setMessage('Task deleted successfully.')
    } catch (err) {
      setError(err.message || 'Failed to delete task.')
    }
  }

  // Calculate dashboard metrics from loaded tasks
  const todayStr = new Date().toISOString().slice(0, 10)
  const totalCount = tasks.length
  const completedCount = tasks.filter((t) => t.status === 'Completed').length
  const overdueCount = tasks.filter(
    (t) => t.status !== 'Completed' && String(t.due_date).slice(0, 10) < todayStr
  ).length
  const upcomingCount = tasks.filter(
    (t) => t.status !== 'Completed' && String(t.due_date).slice(0, 10) >= todayStr
  ).length

  const currentUser = users[0] || { name: 'User123', email: 'user@example.com' }

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>TaskHive</h1>

        <nav>
          <button onClick={() => navigateTo('dashboard')}>Dashboard</button>
          <button onClick={() => navigateTo('tasks')}>Tasks</button>
          <button onClick={() => navigateTo('create')}>Create Task</button>
        </nav>

        <div className="user-info">
          <p>{currentUser.name}</p>
          <p>{currentUser.email}</p>
        </div>
      </aside>

      <main className="main-content">
        {error && <p className="error-message">{error}</p>}
        {message && <p className="success-message">{message}</p>}

        {page === 'dashboard' && (
          <>
            <h2>Dashboard</h2>
            <p>Welcome back!</p>

            <div className="dashboard-cards">
              <div className="card">
                <h3>{totalCount}</h3>
                <p>Total Tasks</p>
              </div>

              <div className="card">
                <h3>{completedCount}</h3>
                <p>Completed</p>
              </div>

              <div className="card">
                <h3>{overdueCount}</h3>
                <p>Overdue</p>
              </div>

              <div className="card">
                <h3>{upcomingCount}</h3>
                <p>Upcoming</p>
              </div>
            </div>

            <section className="dashboard-task">
              <h2>Recent Tasks</h2>
              {loading ? (
                <p>Loading tasks...</p>
              ) : tasks.length === 0 ? (
                <p>No tasks found.</p>
              ) : (
                tasks.slice(0, 3).map((task) => (
                  <div className="task-card" key={task.id}>
                    <h3>{task.title}</h3>
                    <p>{task.description}</p>
                    <p><strong>Priority:</strong> {task.priority}</p>
                    <p><strong>Status:</strong> {task.status}</p>
                    <p><strong>Assigned To:</strong> {task.assigned_to || task.assigned_user_name}</p>
                  </div>
                ))
              )}
            </section>
          </>
        )}

        {page === 'tasks' && (
          <section className="task-list">
            <h2>Tasks</h2>

            <div className="task-controls">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value)}
              >
                <option value="All">All Priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>

              <input
                type="date"
                value={dueDateFilter}
                onChange={(event) => setDueDateFilter(event.target.value)}
              />

              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="">Sort By</option>
                <option value="dueDate">Due Date</option>
                <option value="priority">Priority</option>
                <option value="assignedUser">Assigned User</option>
              </select>
            </div>

            {loading ? (
              <p>Loading tasks...</p>
            ) : tasks.length === 0 ? (
              <p>No tasks available.</p>
            ) : (
              tasks.map((task) => (
                <div className="task-card" key={task.id}>
                  <h3>{task.title}</h3>
                  <p>{task.description}</p>
                  <p><strong>Due Date:</strong> {formatDueDate(task.due_date)}</p>
                  <p><strong>Priority:</strong> {task.priority}</p>
                  <p><strong>Status:</strong> {task.status}</p>
                  <p><strong>Assigned To:</strong> {task.assigned_to || task.assigned_user_name}</p>

                  <div className="task-actions">
                    <button onClick={() => handleEditClick(task)}>Edit</button>
                    <button className="delete-btn" onClick={() => handleDeleteTask(task.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {page === 'create' && (
          <CreateTask users={users} onTaskCreated={handleCreateTask} />
        )}

        {page === 'edit' && (
          <EditTask
            task={selectedTask || tasks[0]}
            users={users}
            onTaskUpdated={handleUpdateTask}
            onCancel={() => navigateTo('tasks')}
          />
        )}
      </main>
    </div>
  )
}

export default App
