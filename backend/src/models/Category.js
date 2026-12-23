const mongoose = require('mongoose');
const { TRANSACTION_TYPES } = require('./Transaction');

const DEFAULT_CATEGORIES = {
  expense: [
    'Food',
    'Transport',
    'Housing',
    'Utilities',
    'Entertainment',
    'Healthcare',
    'Shopping',
    'Education',
    'Other',
  ],
  income: [
    'Salary',
    'Freelance',
    'Investments',
    'Business',
    'Gift',
    'Other',
  ],
};

const categorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [1, 'Category name cannot be empty'],
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    type: {
      type: String,
      required: [true, 'Category type is required'],
      enum: {
        values: TRANSACTION_TYPES,
        message: 'Type must be either "income" or "expense"',
      },
      lowercase: true,
      trim: true,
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

categorySchema.index(
  { userId: 1, name: 1, type: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

module.exports = mongoose.model('Category', categorySchema);
module.exports.DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;
