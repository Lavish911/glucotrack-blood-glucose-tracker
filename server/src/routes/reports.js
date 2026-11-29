const express = require('express');
const authenticate = require('../middleware/authMiddleware');
const reportController = require('../controllers/reportController');

const router = express.Router();

router.use(authenticate);

router.get('/daily', reportController.daily);
router.get('/month-to-date', reportController.monthToDate);
router.get('/previous-month', reportController.previousMonth);

module.exports = router;
