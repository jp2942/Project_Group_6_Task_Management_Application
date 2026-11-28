const express = require('express');
const router = express.Router();
const {
  getAllTasks,
  getTaskStats,
  getTaskById,
  createTask,
  updateTask,
  assignTask,
  updateTaskStatus,
  deleteTask,
} = require('../controllers/taskController');

// List, filter, sort, or create tasks
router.route('/')
  .get(getAllTasks)
  .post(createTask);

// Get task summary stats for the dashboard
router.get('/stats', getTaskStats);

// Assign a task to a user
router.patch('/:id/assign', assignTask);

// Update a task's status or progress
router.patch('/:id/status', updateTaskStatus);

// Get, update, or delete a specific task
router.route('/:id')
  .get(getTaskById)
  .put(updateTask)
  .patch(updateTask)
  .delete(deleteTask);

module.exports = router;
