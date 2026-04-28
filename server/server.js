const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/todo_app';

const STATUS_VALUES = ['todo', 'done'];
const PRIORITY_VALUES = ['high', 'medium', 'low'];
const SORT_VALUES = ['deadline', 'createdAt', 'priority'];
const ORDER_VALUES = ['asc', 'desc'];

const todoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    deadline: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: STATUS_VALUES,
      default: 'todo',
      required: true,
    },
    priority: {
      type: String,
      enum: PRIORITY_VALUES,
      default: 'medium',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

todoSchema.index({ title: 'text' });
todoSchema.index({ status: 1, createdAt: -1 });
todoSchema.index({ deadline: 1 });

const Todo = mongoose.model('Todo', todoSchema);

app.use(express.json());

const asyncHandler = (handler) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (error) {
    next(error);
  }
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeTodoInput = (body, partial = false) => {
  const payload = {};

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'title')) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      const error = new Error('Title is required');
      error.status = 400;
      throw error;
    }
    payload.title = title;
  }

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'deadline')) {
    if (body.deadline === undefined || body.deadline === null || body.deadline === '') {
      payload.deadline = null;
    } else {
      const deadline = new Date(body.deadline);
      if (Number.isNaN(deadline.getTime())) {
        const error = new Error('Deadline must be a valid date');
        error.status = 400;
        throw error;
      }
      payload.deadline = deadline;
    }
  }

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'status')) {
    const status = body.status || 'todo';
    if (!STATUS_VALUES.includes(status)) {
      const error = new Error('Status must be todo or done');
      error.status = 400;
      throw error;
    }
    payload.status = status;
  }

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'priority')) {
    const priority = body.priority || 'medium';
    if (!PRIORITY_VALUES.includes(priority)) {
      const error = new Error('Priority must be high, medium, or low');
      error.status = 400;
      throw error;
    }
    payload.priority = priority;
  }

  return payload;
};

const buildTodoQuery = ({ search, status }) => {
  const query = {};

  if (typeof search === 'string' && search.trim()) {
    query.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }

  if (status) {
    if (!STATUS_VALUES.includes(status)) {
      const error = new Error('Status filter must be todo or done');
      error.status = 400;
      throw error;
    }
    query.status = status;
  }

  return query;
};

const buildSortPipeline = (sort = 'createdAt', order = 'asc') => {
  if (sort && !SORT_VALUES.includes(sort)) {
    const error = new Error('Sort must be deadline, createdAt, or priority');
    error.status = 400;
    throw error;
  }

  if (order && !ORDER_VALUES.includes(order)) {
    const error = new Error('Order must be asc or desc');
    error.status = 400;
    throw error;
  }

  const sortKey = sort || 'createdAt';
  const sortOrder = order || 'asc';
  const direction = sortOrder === 'desc' ? -1 : 1;

  if (sortKey === 'priority') {
    return [
      {
        $addFields: {
          priorityRank: {
            $switch: {
              branches: [
                { case: { $eq: ['$priority', 'high'] }, then: 1 },
                { case: { $eq: ['$priority', 'medium'] }, then: 2 },
                { case: { $eq: ['$priority', 'low'] }, then: 3 },
              ],
              default: 2,
            },
          },
        },
      },
      { $sort: { priorityRank: direction, createdAt: -1 } },
      { $project: { priorityRank: 0 } },
    ];
  }

  return [{ $sort: { [sortKey]: direction, createdAt: -1 } }];
};

app.get(
  '/todos',
  asyncHandler(async (req, res) => {
    const query = buildTodoQuery(req.query);
    const pipeline = [{ $match: query }, ...buildSortPipeline(req.query.sort, req.query.order)];
    const todos = await Todo.aggregate(pipeline);
    res.json(todos);
  })
);

app.get(
  '/todos/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid todo id' });
    }

    const todo = await Todo.findById(req.params.id);
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    res.json(todo);
  })
);

app.post(
  '/todos',
  asyncHandler(async (req, res) => {
    const todo = await Todo.create(normalizeTodoInput(req.body));
    res.status(201).json(todo);
  })
);

app.put(
  '/todos/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid todo id' });
    }

    const todo = await Todo.findByIdAndUpdate(
      req.params.id,
      normalizeTodoInput(req.body, true),
      { new: true, runValidators: true }
    );

    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    res.json(todo);
  })
);

app.delete(
  '/todos/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid todo id' });
    }

    const todo = await Todo.findByIdAndDelete(req.params.id);
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    res.json({ message: 'Todo deleted' });
  })
);

app.use('/todos', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

const clientBuildPath = path.join(__dirname, '..', 'client', 'build');
app.use(express.static(clientBuildPath));

app.get(/.*/, (req, res) => {
  res.sendFile(path.join(clientBuildPath, 'index.html'));
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message = status === 500 ? 'Internal server error' : err.message;
  console.error(err);
  res.status(status).json({ error: message });
});

const start = async () => {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
  });
};

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
