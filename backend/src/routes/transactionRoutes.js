const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');

const router = express.Router();

router.use(protect);

router.route('/').post(createTransaction).get(getTransactions);

router
  .route('/:id')
  .get(getTransactionById)
  .put(updateTransaction)
  .patch(updateTransaction)
  .delete(deleteTransaction);

module.exports = router;
