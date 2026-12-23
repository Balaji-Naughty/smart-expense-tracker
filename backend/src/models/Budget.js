const mongoose = require('mongoose');
const { MONTH_REGEX } = require('../utils/dateUtils');

const BUDGET_SCOPES = ['overall', 'category'];

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    month: {
      type: String,
      required: [true, 'Month is required'],
      trim: true,
      match: [MONTH_REGEX, 'Month must be in YYYY-MM format (e.g., 2026-12)'],
    },
    scope: {
      type: String,
      required: [true, 'Budget scope is required'],
      enum: {
        values: BUDGET_SCOPES,
        message: 'Scope must be either "overall" or "category"',
      },
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
      default: null,
    },
    amount: {
      type: Number,
      required: [true, 'Budget amount is required'],
      validate: {
        validator(value) {
          return typeof value === 'number' && Number.isFinite(value) && value > 0;
        },
        message: 'Budget amount must be a positive number greater than 0',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

budgetSchema.index(
  { userId: 1, month: 1, scope: 1, category: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);
budgetSchema.index({ userId: 1, month: 1 });

module.exports = mongoose.model('Budget', budgetSchema);
module.exports.BUDGET_SCOPES = BUDGET_SCOPES;
