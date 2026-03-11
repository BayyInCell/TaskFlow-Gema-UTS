/**
 * Task Controller
 * Full CRUD for tasks. All routes require authenticated user via JWT middleware.
 * Each user can only access/modify their own tasks (data isolation).
 */

const { v4: uuidv4 } = require('uuid');
const store = require('../data/store');

// ─── Constants ────────────────────────────────────────────────────────────────

const VALID_STATUSES = ['pending', 'in-progress', 'completed'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const sanitizeTask = (task) => ({ ...task }); // Expose all task fields to owner

const isValidDate = (dateStr) => {
  if (!dateStr) return true; // Optional field
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
};

// ─── GET /api/tasks ───────────────────────────────────────────────────────────

/**
 * Returns all tasks for the authenticated user.
 * Supports query params: ?status=pending&priority=high&sort=dueDate
 */
const getAllTasks = (req, res) => {
  try {
    const userId = req.user.id;
    let tasks = store.tasks.filter((t) => t.userId === userId);

    // ── Filtering
    const { status, priority, search } = req.query;

    if (status && VALID_STATUSES.includes(status)) {
      tasks = tasks.filter((t) => t.status === status);
    }

    if (priority && VALID_PRIORITIES.includes(priority)) {
      tasks = tasks.filter((t) => t.priority === priority);
    }

    if (search && typeof search === 'string') {
      const keyword = search.toLowerCase().trim();
      tasks = tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(keyword) ||
          (t.description && t.description.toLowerCase().includes(keyword))
      );
    }

    // ── Sorting: newest first by default
    tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks: tasks.map(sanitizeTask),
    });
  } catch (error) {
    console.error('[taskController.getAllTasks]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// ─── GET /api/tasks/:id ───────────────────────────────────────────────────────

const getTaskById = (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const task = store.tasks.find((t) => t.id === id && t.userId === userId);

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    return res.status(200).json({ success: true, task: sanitizeTask(task) });
  } catch (error) {
    console.error('[taskController.getTaskById]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// ─── POST /api/tasks ──────────────────────────────────────────────────────────

const createTask = (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description, status, priority, dueDate } = req.body;

    // ── Validation
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    if (title.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Title must not exceed 100 characters.',
      });
    }

    if (description && String(description).length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Description must not exceed 500 characters.',
      });
    }

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${VALID_PRIORITIES.join(', ')}.`,
      });
    }

    if (dueDate && !isValidDate(dueDate)) {
      return res.status(400).json({ success: false, message: 'Invalid due date format.' });
    }

    const now = new Date().toISOString();
    const newTask = {
      id: uuidv4(),
      userId,
      title: title.trim(),
      description: description ? String(description).trim() : '',
      status: status || 'pending',
      priority: priority || 'medium',
      dueDate: dueDate || null,
      createdAt: now,
      updatedAt: now,
    };

    store.tasks.push(newTask);

    return res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      task: sanitizeTask(newTask),
    });
  } catch (error) {
    console.error('[taskController.createTask]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// ─── PUT /api/tasks/:id ───────────────────────────────────────────────────────

const updateTask = (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const taskIndex = store.tasks.findIndex((t) => t.id === id && t.userId === userId);

    if (taskIndex === -1) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const { title, description, status, priority, dueDate } = req.body;

    // ── Validate only fields that are present in the request
    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length === 0) {
        return res.status(400).json({ success: false, message: 'Task title cannot be empty.' });
      }
      if (title.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Title must not exceed 100 characters.',
        });
      }
    }

    if (description !== undefined && String(description).length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Description must not exceed 500 characters.',
      });
    }

    if (status !== undefined && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${VALID_PRIORITIES.join(', ')}.`,
      });
    }

    if (dueDate !== undefined && dueDate !== null && !isValidDate(dueDate)) {
      return res.status(400).json({ success: false, message: 'Invalid due date format.' });
    }

    // ── Apply updates (patch-style: only update provided fields)
    const existing = store.tasks[taskIndex];
    const updatedTask = {
      ...existing,
      ...(title !== undefined && { title: title.trim() }),
      ...(description !== undefined && { description: String(description).trim() }),
      ...(status !== undefined && { status }),
      ...(priority !== undefined && { priority }),
      ...(dueDate !== undefined && { dueDate: dueDate || null }),
      updatedAt: new Date().toISOString(),
    };

    store.tasks[taskIndex] = updatedTask;

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      task: sanitizeTask(updatedTask),
    });
  } catch (error) {
    console.error('[taskController.updateTask]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// ─── DELETE /api/tasks/:id ────────────────────────────────────────────────────

const deleteTask = (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const taskIndex = store.tasks.findIndex((t) => t.id === id && t.userId === userId);

    if (taskIndex === -1) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    store.tasks.splice(taskIndex, 1);

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully.',
    });
  } catch (error) {
    console.error('[taskController.deleteTask]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

module.exports = { getAllTasks, getTaskById, createTask, updateTask, deleteTask };
