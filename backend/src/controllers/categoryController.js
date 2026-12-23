const mongoose = require('mongoose');
const Category = require('../models/Category');
const { DEFAULT_CATEGORIES } = Category;
const { TRANSACTION_TYPES } = require('../models/Transaction');
const { escapeRegex } = require('../utils/dateUtils');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const getCategories = async (req, res, next) => {
  try {
    const { type } = req.query;
    const filter = { userId: req.user._id };

    if (type !== undefined && String(type).trim() !== '') {
      const normalizedType = String(type).trim().toLowerCase();
      if (!TRANSACTION_TYPES.includes(normalizedType)) {
        return res.status(400).json({
          status: 'error',
          message: 'Type must be either "income" or "expense"',
        });
      }
      filter.type = normalizedType;
    }

    const customCategories = await Category.find(filter).sort({ type: 1, name: 1 });

    if (filter.type) {
      const defaults = DEFAULT_CATEGORIES[filter.type];
      const customNames = customCategories.map((c) => c.name);
      const merged = [...defaults];
      const seen = new Set(defaults.map((name) => name.toLowerCase()));

      for (const name of customNames) {
        if (!seen.has(name.toLowerCase())) {
          merged.push(name);
          seen.add(name.toLowerCase());
        }
      }

      return res.status(200).json({
        status: 'success',
        type: filter.type,
        defaults,
        custom: customCategories,
        categories: merged,
      });
    }

    const categories = {
      expense: [...DEFAULT_CATEGORIES.expense],
      income: [...DEFAULT_CATEGORIES.income],
    };

    const seen = {
      expense: new Set(DEFAULT_CATEGORIES.expense.map((name) => name.toLowerCase())),
      income: new Set(DEFAULT_CATEGORIES.income.map((name) => name.toLowerCase())),
    };

    for (const cat of customCategories) {
      if (!seen[cat.type].has(cat.name.toLowerCase())) {
        categories[cat.type].push(cat.name);
        seen[cat.type].add(cat.name.toLowerCase());
      }
    }

    return res.status(200).json({
      status: 'success',
      defaults: DEFAULT_CATEGORIES,
      custom: customCategories,
      categories,
    });
  } catch (error) {
    return next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, type } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Category name is required',
      });
    }

    const trimmedName = name.trim();
    if (trimmedName.length > 50) {
      return res.status(400).json({
        status: 'error',
        message: 'Category name cannot exceed 50 characters',
      });
    }

    if (
      typeof type !== 'string' ||
      !TRANSACTION_TYPES.includes(type.trim().toLowerCase())
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Type must be either "income" or "expense"',
      });
    }

    const normalizedType = type.trim().toLowerCase();

    const existsInDefaults = DEFAULT_CATEGORIES[normalizedType].some(
      (cat) => cat.toLowerCase() === trimmedName.toLowerCase()
    );
    if (existsInDefaults) {
      return res.status(409).json({
        status: 'error',
        message: `Category "${trimmedName}" already exists as a default ${normalizedType} category`,
      });
    }

    const existingCustom = await Category.findOne({
      userId: req.user._id,
      type: normalizedType,
      name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' },
    });
    if (existingCustom) {
      return res.status(409).json({
        status: 'error',
        message: `Category "${trimmedName}" already exists`,
      });
    }

    const category = await Category.create({
      userId: req.user._id,
      name: trimmedName,
      type: normalizedType,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Category created successfully',
      category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        status: 'error',
        message: 'Category already exists',
      });
    }
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        status: 'error',
        message: messages.join('. '),
      });
    }
    return next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid category ID',
      });
    }

    const category = await Category.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Category deleted successfully',
      deletedId: category._id,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCategories,
  createCategory,
  deleteCategory,
};
