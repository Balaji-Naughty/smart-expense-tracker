const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { TRANSACTION_TYPES } = Transaction;
const {
  parseDateInput,
  isValidDate,
  escapeRegex,
} = require('../utils/dateUtils');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const validateAmount = (amount) => {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return 'Amount must be a positive number greater than 0';
  }
  return null;
};

const validateType = (type) => {
  if (
    typeof type !== 'string' ||
    !TRANSACTION_TYPES.includes(type.trim().toLowerCase())
  ) {
    return 'Type must be either "income" or "expense"';
  }
  return null;
};

const validateTransactionDate = (value) => {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    return { error: 'Date must be a valid date string or timestamp' };
  }
  const parsed = parseDateInput(value);
  if (!isValidDate(parsed)) {
    return { error: 'Date must be a valid date' };
  }
  return { date: parsed };
};

const handleMongooseError = (error, res, next) => {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map((err) => err.message);
    return res.status(400).json({
      status: 'error',
      message: messages.join('. '),
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid identifier or field value',
    });
  }

  return next(error);
};

const createTransaction = async (req, res, next) => {
  try {
    const { title, amount, type, category, date, description } = req.body || {};

    if (typeof title !== 'string' || title.trim().length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'Title is required and must be at least 2 characters long',
      });
    }

    if (title.trim().length > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Title cannot exceed 100 characters',
      });
    }

    const amountError = validateAmount(amount);
    if (amountError) {
      return res.status(400).json({
        status: 'error',
        message: amountError,
      });
    }

    const typeError = validateType(type);
    if (typeError) {
      return res.status(400).json({
        status: 'error',
        message: typeError,
      });
    }

    if (typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Category is required',
      });
    }

    if (category.trim().length > 50) {
      return res.status(400).json({
        status: 'error',
        message: 'Category cannot exceed 50 characters',
      });
    }

    let parsedDate = new Date();
    if (date !== undefined && date !== null && date !== '') {
      const dateResult = validateTransactionDate(date);
      if (dateResult.error) {
        return res.status(400).json({
          status: 'error',
          message: dateResult.error,
        });
      }
      parsedDate = dateResult.date;
    }

    if (description !== undefined && description !== null) {
      if (typeof description !== 'string') {
        return res.status(400).json({
          status: 'error',
          message: 'Description must be a string',
        });
      }
      if (description.trim().length > 500) {
        return res.status(400).json({
          status: 'error',
          message: 'Description cannot exceed 500 characters',
        });
      }
    }

    const transaction = await Transaction.create({
      userId: req.user._id,
      title: title.trim(),
      amount,
      type: type.trim().toLowerCase(),
      category: category.trim(),
      date: parsedDate,
      description: typeof description === 'string' ? description.trim() : '',
    });

    return res.status(201).json({
      status: 'success',
      message: 'Transaction created successfully',
      transaction,
    });
  } catch (error) {
    return handleMongooseError(error, res, next);
  }
};

const getTransactions = async (req, res, next) => {
  try {
    const {
      search,
      category,
      type,
      startDate,
      endDate,
      page = '1',
      limit = '50',
    } = req.query;

    const filter = { userId: req.user._id };

    if (type !== undefined && String(type).trim() !== '') {
      const typeError = validateType(String(type));
      if (typeError) {
        return res.status(400).json({
          status: 'error',
          message: typeError,
        });
      }
      filter.type = String(type).trim().toLowerCase();
    }

    if (category !== undefined && String(category).trim() !== '') {
      const escapedCategory = escapeRegex(String(category).trim());
      filter.category = { $regex: `^${escapedCategory}$`, $options: 'i' };
    }

    if (startDate !== undefined || endDate !== undefined) {
      const dateFilter = {};

      if (startDate !== undefined && String(startDate).trim() !== '') {
        const parsedStart = parseDateInput(String(startDate));
        if (!isValidDate(parsedStart)) {
          return res.status(400).json({
            status: 'error',
            message: 'startDate must be a valid date',
          });
        }
        dateFilter.$gte = parsedStart;
      }

      if (endDate !== undefined && String(endDate).trim() !== '') {
        const parsedEnd = parseDateInput(String(endDate), { endOfDay: true });
        if (!isValidDate(parsedEnd)) {
          return res.status(400).json({
            status: 'error',
            message: 'endDate must be a valid date',
          });
        }
        dateFilter.$lte = parsedEnd;
      }

      if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
        return res.status(400).json({
          status: 'error',
          message: 'startDate cannot be after endDate',
        });
      }

      if (Object.keys(dateFilter).length > 0) {
        filter.date = dateFilter;
      }
    }

    if (search !== undefined && String(search).trim() !== '') {
      const escapedSearch = escapeRegex(String(search).trim());
      const searchRegex = { $regex: escapedSearch, $options: 'i' };
      filter.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { category: searchRegex },
      ];
    }

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Transaction.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      count: transactions.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      transactions,
    });
  } catch (error) {
    return handleMongooseError(error, res, next);
  }
};

const getTransactionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid transaction ID',
      });
    }

    const transaction = await Transaction.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaction not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      transaction,
    });
  } catch (error) {
    return handleMongooseError(error, res, next);
  }
};

const updateTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid transaction ID',
      });
    }

    const allowedFields = ['title', 'amount', 'type', 'category', 'date', 'description'];
    const body = req.body || {};
    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide at least one valid field to update',
      });
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'title')) {
      if (typeof updates.title !== 'string' || updates.title.trim().length < 2) {
        return res.status(400).json({
          status: 'error',
          message: 'Title must be at least 2 characters long',
        });
      }
      if (updates.title.trim().length > 100) {
        return res.status(400).json({
          status: 'error',
          message: 'Title cannot exceed 100 characters',
        });
      }
      updates.title = updates.title.trim();
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'amount')) {
      const amountError = validateAmount(updates.amount);
      if (amountError) {
        return res.status(400).json({
          status: 'error',
          message: amountError,
        });
      }
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'type')) {
      const typeError = validateType(updates.type);
      if (typeError) {
        return res.status(400).json({
          status: 'error',
          message: typeError,
        });
      }
      updates.type = updates.type.trim().toLowerCase();
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'category')) {
      if (typeof updates.category !== 'string' || !updates.category.trim()) {
        return res.status(400).json({
          status: 'error',
          message: 'Category cannot be empty',
        });
      }
      if (updates.category.trim().length > 50) {
        return res.status(400).json({
          status: 'error',
          message: 'Category cannot exceed 50 characters',
        });
      }
      updates.category = updates.category.trim();
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'date')) {
      const dateResult = validateTransactionDate(updates.date);
      if (dateResult.error) {
        return res.status(400).json({
          status: 'error',
          message: dateResult.error,
        });
      }
      updates.date = dateResult.date;
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'description')) {
      if (typeof updates.description !== 'string') {
        return res.status(400).json({
          status: 'error',
          message: 'Description must be a string',
        });
      }
      if (updates.description.trim().length > 500) {
        return res.status(400).json({
          status: 'error',
          message: 'Description cannot exceed 500 characters',
        });
      }
      updates.description = updates.description.trim();
    }

    const transaction = await Transaction.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    if (!transaction) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaction not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Transaction updated successfully',
      transaction,
    });
  } catch (error) {
    return handleMongooseError(error, res, next);
  }
};

const deleteTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid transaction ID',
      });
    }

    const transaction = await Transaction.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaction not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Transaction deleted successfully',
      deletedId: transaction._id,
    });
  } catch (error) {
    return handleMongooseError(error, res, next);
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
};
