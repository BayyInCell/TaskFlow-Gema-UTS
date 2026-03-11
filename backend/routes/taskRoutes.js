const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/taskController');

// ALL task routes are protected by JWT middleware
router.use(authenticate);

// GET    /api/tasks          → Get all tasks for the authenticated user
router.get('/', getAllTasks);

// GET    /api/tasks/:id      → Get a single task by ID
router.get('/:id', getTaskById);

// POST   /api/tasks          → Create a new task
router.post('/', createTask);

// PUT    /api/tasks/:id      → Update a task (partial update supported)
router.put('/:id', updateTask);

// DELETE /api/tasks/:id      → Delete a task
router.delete('/:id', deleteTask);

module.exports = router;
