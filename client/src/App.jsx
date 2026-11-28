import { useState } from 'react'
import CreateTask from './components/CreateTask'
import EditTask from './components/EditTask'
import './App.css'

function App() {
  const [page, setPage] = useState('dashboard')
  const [selectedTask, setSelectedTask] = useState(null)
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [dueDateFilter, setDueDateFilter] = useState('')
  const [sortBy, setSortBy] = useState('')

  const sampleTask = {
    title: 'Finish project proposal',
    description: 'Complete and review the project proposal before submission',
    dueDate: '2026-11-15',
    priority: 'High',
    status: 'In Progress',
    assignedUser: 'User123',
  }

  const tasks = [
    sampleTask,
    {
      title: 'Complete database testing',
      description: 'Test the task database queries before the next meeting',
      dueDate: '2026-11-30',
      priority: 'Medium',
      status: 'To Do',
      assignedUser: 'Jaden'
    },

    {
      title: 'Finish backend routes',
      description: 'Complete and test API routes for task management',
      dueDate: '2026-12-02',
      priority: 'High',
      status: 'In Progress',
      assignedUser: 'Anthony'
    },

    {
      title: 'Update project documentation',
      description: 'Add the latest Phase 2 progress to the project report',
      dueDate: '2026-12-05',
      priority: 'Low',
      status: 'Completed',
      assignedUser: 'Robyn'
    }
  ]

  const filteredTasks = tasks.filter((task) => {
    const matchesStatus =
      statusFilter === 'All' || task.status === statusFilter
      
    const matchesPriority =
      priorityFilter === 'All' || task.priority === priorityFilter

    const matchesDueDate =
      dueDateFilter === '' || task.dueDate === dueDateFilter

    return matchesStatus && matchesPriority && matchesDueDate
  })

  const sortedTasks = [...filteredTasks]

  if (sortBy === 'dueDate') {
    sortedTasks.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
  }

  if (sortBy === 'priority') {
    const priorityOrder = {
      High: 1,
      Medium: 2,
      Low: 3
    }

    sortedTasks.sort(
      (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
    )
  }

  if (sortBy === 'assignedUser') {
    sortedTasks.sort((a, b) =>
      a.assignedUser.localeCompare(b.assignedUser)
    )
  }

  const totalTasks = tasks.length

  const CompletedTasks = tasks.filter(
    (task) => task.status === 'Completed'
  ).length

  const overdueTasks = tasks.filter(
    (task) =>
      new Date(task.dueDate) < new Date() &&
      task.status !== 'Completed'
  ).length

  const UpcomingTasks = tasks.filter(
    (task) => 
      new Date(task.dueDate) >= new Date() &&
      task.status !== 'Completed'
  ).length

  return (
    <div className="app">
      <aside className="sidebar">
         <h1>TaskHive</h1>

        <nav>
          <button onClick={() => setPage('dashboard')}>Dashboard</button>
          <button onClick={() => setPage('tasks')}>Tasks</button>
          <button onClick={() => setPage('create')}>Create Task</button>
        </nav>

        <div className="user-info">
          <p>User123</p>
          <p>user@example.com</p>
        </div>
      </aside>

      <main className="main-content">
        {page === 'dashboard' && (
          <>
            <h2>Dashboard</h2>
            <p>Welcome back!</p>

            <div className="dashboard-cards">
              <div className="card">
                <h3>{totalTasks}</h3>
                <p>Total Tasks</p>
              </div>

              <div className="card">
                <h3>{CompletedTasks}</h3>
                <p>Completed</p>
              </div>

              <div className="card">
                <h3>{overdueTasks}</h3>
                <p>Overdue</p>
              </div>

              <div className="card">
                <h3>{UpcomingTasks}</h3>
                <p>Upcoming</p>
              </div>
            </div>

            <section className="dashboard-task">
              <h2>Recent Tasks</h2>
              <div className="task-card">
                <h3>Finish project proposal</h3>
                <p>Complete and review the project proposal before submission</p>
                <p><strong>Priority:</strong> High</p>
                <p><strong>Status:</strong> In Progress</p>
                <p><strong>Assigned To:</strong> User123</p>
              </div>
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

            {sortedTasks.map((task, index) => (
              <div className="task-card" key={index}>
                <h3>{task.title}</h3>
                <p>{task.description}</p>
                <p><strong>Due Date:</strong> {task.dueDate}</p>
                <p><strong>Priority:</strong> {task.priority}</p>
                <p><strong>Status:</strong> {task.status}</p>
                <p><strong>Assigned To:</strong> {task.assignedUser}</p>

                <button 
                  onClick={() => {
                    setSelectedTask(task)
                    setPage('edit')
                  }}
                >
                  Edit
                </button>
              </div>
            ))}
          </section>
        )}
      
        {page === 'create' && <CreateTask />}
        {page === 'edit' && selectedTask && <EditTask task={selectedTask} />}
      </main>
    </div>
  )
}

export default App