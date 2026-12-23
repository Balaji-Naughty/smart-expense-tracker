const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  createBudget,
  getBudgets,
  getBudgetById,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');

const router = express.Router();

router.use(protect);

router.route('/').post(createBudget).get(getBudgets);

router
  .route('/:id')
  .get(getBudgetById)
  .put(updateBudget)
  .patch(updateBudget)
  .delete(deleteBudget);

module.exports = router;
