import { useState, useEffect, useCallback } from 'react'
import CreateTask from './components/CreateTask'
import EditTask from './components/EditTask'
import {
  fetchTasks,
  fetchTaskStats,
  fetchUsers,
  createTask,
  updateTask,
  deleteTask,
} from './api'
import './App.css'

// Format ISO date string into a readable date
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

const EMPTY_STATS = {
  total: 0,
  todo: 0,
  in_progress: 0,
  completed: 0,
  overdue: 0,
  upcoming: 0,
}

// Main application component
function App() {
  const [page, setPage] = useState('dashboard')
  const [tasks, setTasks] = useState([])
  const [recentTasks, setRecentTasks] = useState([])
  const [stats, setStats] = useState(EMPTY_STATS)
  const [users, setUsers] = useState([])
  const [selectedTask, setSelectedTask] = useState(null)
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [dueDateFilter, setDueDateFilter] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // Load dashboard stats and recent tasks from the backend
  const loadDashboardData = useCallback(async () => {
    const [statsData, latestTasks] = await Promise.all([
      fetchTaskStats(),
      fetchTasks({ sortBy: 'created_at', sortOrder: 'desc' }),
    ])
    setStats(statsData)
    setRecentTasks(latestTasks.slice(0, 3))
  }, [])

  // Load filtered and sorted tasks from the backend
  const loadFilteredTasks = useCallback(async () => {
    const taskData = await fetchTasks({
      status: statusFilter,
      priority: priorityFilter,
      dueDate: dueDateFilter,
      sortBy,
    })
    setTasks(taskData)
  }, [statusFilter, priorityFilter, dueDateFilter, sortBy])

  // Load users and dashboard data on mount
  useEffect(() => {
    async function loadInitialData() {
      setLoading(true)
      setError('')
      try {
        const [userData] = await Promise.all([fetchUsers(), loadDashboardData()])
        setUsers(userData)
      } catch (err) {
        setError(err.message || 'Failed to load data from server.')
      } finally {
        setLoading(false)
      }
    }
    loadInitialData()
  }, [loadDashboardData])

  // Reload tasks when filter or sort options change
  useEffect(() => {
    let ignore = false

    async function syncTasks() {
      setError('')
      try {
        const taskData = await fetchTasks({
          status: statusFilter,
          priority: priorityFilter,
          dueDate: dueDateFilter,
          sortBy,
        })
        if (!ignore) {
          setTasks(taskData)
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Failed to load tasks from server.')
        }
      }
    }

    syncTasks()
    return () => {
      ignore = true
    }
  }, [statusFilter, priorityFilter, dueDateFilter, sortBy])

  // Switch page and clear status messages
  function navigateTo(targetPage) {
    setError('')
    setMessage('')
    setPage(targetPage)
  }

  // Create a task and refresh lists and stats
  async function handleCreateTask(taskData) {
    setError('')
    const created = await createTask(taskData)
    await Promise.all([loadFilteredTasks(), loadDashboardData()])
    setMessage(`Task "${created.title}" created successfully.`)
    setPage('tasks')
  }

  // Open the edit form for a task
  function handleEditClick(task) {
    setError('')
    setMessage('')
    setSelectedTask(task)
    setPage('edit')
  }

  // Update a task and refresh lists and stats
  async function handleUpdateTask(id, taskData) {
    setError('')
    const updated = await updateTask(id, taskData)
    setSelectedTask(updated)
    await Promise.all([loadFilteredTasks(), loadDashboardData()])
    setMessage(`Task "${updated.title}" updated successfully.`)
    setPage('tasks')
  }

  // Delete a task and refresh lists and stats
  async function handleDeleteTask(id) {
    setError('')
    setMessage('')
    try {
      await deleteTask(id)
      await Promise.all([loadFilteredTasks(), loadDashboardData()])
      setMessage('Task deleted successfully.')
    } catch (err) {
      setError(err.message || 'Failed to delete task.')
    }
  }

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
                <h3>{stats.total}</h3>
                <p>Total Tasks</p>
              </div>

              <div className="card">
                <h3>{stats.completed}</h3>
                <p>Completed</p>
              </div>

              <div className="card">
                <h3>{stats.overdue}</h3>
                <p>Overdue</p>
              </div>

              <div className="card">
                <h3>{stats.upcoming}</h3>
                <p>Upcoming</p>
              </div>
            </div>

            <section className="dashboard-tasks">
              <h2>Recent Tasks</h2>
              {loading ? (
                <p>Loading tasks...</p>
              ) : recentTasks.length === 0 ? (
                <p>No tasks found.</p>
              ) : (
                recentTasks.map((task) => (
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
