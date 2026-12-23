const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  getMonthlyReport,
  exportReportCsv,
} = require('../controllers/reportController');

const router = express.Router();

router.use(protect);

router.get('/monthly', getMonthlyReport);
router.get('/export/csv', exportReportCsv);

module.exports = router;
