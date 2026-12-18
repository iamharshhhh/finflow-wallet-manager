const express = require('express');
const {
  getBudgets,
  upsertBudget,
  deleteBudget,
} = require('../controllers/budgetController');

const router = express.Router();

router.get('/', getBudgets);
router.post('/', upsertBudget);
router.delete('/:id', deleteBudget);

module.exports = router;
