const express = require('express');
const { getBudgets, upsertBudget } = require('../controllers/budgetController');

const router = express.Router();

router.get('/', getBudgets);
router.post('/', upsertBudget);

module.exports = router;
