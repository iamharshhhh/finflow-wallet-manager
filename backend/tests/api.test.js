const assert = require('node:assert/strict');
const { after, before, describe, it } = require('node:test');
const { randomUUID } = require('node:crypto');

const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';
const TEST_MONTH = '2099-01';
const RUN_ID = randomUUID();
const BANK_NAME = `__test_bank__${RUN_ID}`;
const CASH_NAME = `__test_cash__${RUN_ID}`;
const EXPENSE_CATEGORY = `__test_expense__${RUN_ID}`;

const created = {
  transactions: new Set(),
  wallets: new Set(),
  budgets: new Set(),
};

let bankWallet;
let cashWallet;
let transferId;
let healthResponse;
let dashboardBaseline;

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  return { status: response.status, data };
}

function trackCreatedId(collection, response) {
  const id = response.data?.data?._id;
  if (id) created[collection].add(id);
}

async function getWallet(id) {
  const response = await request('/wallets');
  assert.equal(response.status, 200);
  return response.data.data.find((wallet) => wallet._id === id);
}

describe('FinFlow API end-to-end', { concurrency: false }, () => {
  before(async () => {
    healthResponse = await request('/health');
    assert.equal(healthResponse.status, 200, 'API must be running and reachable');
    assert.equal(healthResponse.data.status, 'ok');

    const baselineResponse = await request(`/dashboard/summary?month=${TEST_MONTH}`);
    assert.equal(baselineResponse.status, 200, 'Dashboard API must be available');
    dashboardBaseline = baselineResponse.data.data;
    assert.equal(typeof dashboardBaseline.monthlyIncome, 'number');
    assert.equal(typeof dashboardBaseline.monthlyExpense, 'number');
    assert.equal(typeof dashboardBaseline.netCashFlow, 'number');
  });

  after(async () => {
    const cleanupFailures = [];
    for (const [collection, path] of [
      ['transactions', '/transactions/'],
      ['budgets', '/budgets/'],
      ['wallets', '/wallets/'],
    ]) {
      for (const id of created[collection]) {
        try {
          const response = await request(`${path}${id}`, { method: 'DELETE' });
          if (response.status !== 200 && response.status !== 404) {
            cleanupFailures.push(`${collection} ${id}: HTTP ${response.status}`);
          }
        } catch (error) {
          cleanupFailures.push(`${collection} ${id}: ${error.message}`);
        }
      }
    }
    if (cleanupFailures.length) {
      throw new AggregateError(
        cleanupFailures.map((failure) => new Error(failure)),
        'Failed to clean up some API test records'
      );
    }
  });

  it('returns a healthy status', async () => {
    assert.equal(healthResponse.status, 200);
    assert.equal(healthResponse.data.status, 'ok');
  });

  it('creates two wallets and lists them', async () => {
    const bankResponse = await request('/wallets', {
      method: 'POST',
      body: { name: BANK_NAME, type: 'bank', balance: 1000, currency: 'INR' },
    });
    trackCreatedId('wallets', bankResponse);
    assert.equal(bankResponse.status, 201);
    bankWallet = bankResponse.data.data;

    const cashResponse = await request('/wallets', {
      method: 'POST',
      body: { name: CASH_NAME, type: 'cash', balance: 200, currency: 'INR' },
    });
    trackCreatedId('wallets', cashResponse);
    assert.equal(cashResponse.status, 201);
    cashWallet = cashResponse.data.data;

    assert.ok(bankWallet?._id);
    assert.ok(cashWallet?._id);
    const walletsResponse = await request('/wallets');
    assert.equal(walletsResponse.status, 200);
    const listedIds = new Set(walletsResponse.data.data.map((wallet) => wallet._id));
    assert.ok(listedIds.has(bankWallet._id));
    assert.ok(listedIds.has(cashWallet._id));
  });

  it('applies income and expense changes to the wallet balance', async () => {
    const incomeResponse = await request('/transactions', {
      method: 'POST',
      body: {
        type: 'income',
        amount: 500,
        category: `__test_income__${RUN_ID}`,
        walletId: bankWallet._id,
        date: `${TEST_MONTH}-05`,
      },
    });
    trackCreatedId('transactions', incomeResponse);
    assert.equal(incomeResponse.status, 201);

    const expenseResponse = await request('/transactions', {
      method: 'POST',
      body: {
        type: 'expense',
        amount: 150,
        category: EXPENSE_CATEGORY,
        walletId: bankWallet._id,
        date: `${TEST_MONTH}-06`,
      },
    });
    trackCreatedId('transactions', expenseResponse);
    assert.equal(expenseResponse.status, 201);

    const wallet = await getWallet(bankWallet._id);
    assert.equal(wallet.balance, 1350);
  });

  it('transfers between wallets and rejects invalid transfers', async () => {
    const transferResponse = await request('/transactions', {
      method: 'POST',
      body: {
        type: 'transfer',
        amount: 300,
        category: `__test_transfer__${RUN_ID}`,
        walletId: bankWallet._id,
        toWalletId: cashWallet._id,
        date: `${TEST_MONTH}-07`,
      },
    });
    trackCreatedId('transactions', transferResponse);
    assert.equal(transferResponse.status, 201);
    transferId = transferResponse.data.data._id;

    assert.equal((await getWallet(bankWallet._id)).balance, 1050);
    assert.equal((await getWallet(cashWallet._id)).balance, 500);

    const sameWalletResponse = await request('/transactions', {
      method: 'POST',
      body: {
        type: 'transfer',
        amount: 1,
        category: `__test_same_wallet__${RUN_ID}`,
        walletId: bankWallet._id,
        toWalletId: bankWallet._id,
      },
    });
    assert.equal(sameWalletResponse.status, 400);

    const missingDestinationResponse = await request('/transactions', {
      method: 'POST',
      body: {
        type: 'transfer',
        amount: 1,
        category: `__test_missing_destination__${RUN_ID}`,
        walletId: bankWallet._id,
      },
    });
    assert.equal(missingDestinationResponse.status, 400);
  });

  it('aggregates income, expense, and category spending without transfers', async () => {
    const response = await request(`/dashboard/summary?month=${TEST_MONTH}`);
    assert.equal(response.status, 200);
    const dashboard = response.data.data;
    assert.equal(dashboard.monthlyIncome, dashboardBaseline.monthlyIncome + 500);
    assert.equal(dashboard.monthlyExpense, dashboardBaseline.monthlyExpense + 150);
    assert.equal(dashboard.netCashFlow, dashboardBaseline.netCashFlow + 350);
    assert.equal(typeof dashboard.totalBalance, 'number');
    assert.ok(dashboard.walletCount >= 2);
    assert.ok(dashboard.categoryBreakdown.some(
      (item) => item.category === EXPENSE_CATEGORY && item.total === 150
    ));
  });

  it('upserts a budget and compares spending against its updated limit', async () => {
    const firstResponse = await request('/budgets', {
      method: 'POST',
      body: { category: EXPENSE_CATEGORY, month: TEST_MONTH, monthlyLimit: 300 },
    });
    trackCreatedId('budgets', firstResponse);
    assert.equal(firstResponse.status, 200);

    const secondResponse = await request('/budgets', {
      method: 'POST',
      body: { category: EXPENSE_CATEGORY, month: TEST_MONTH, monthlyLimit: 600 },
    });
    trackCreatedId('budgets', secondResponse);
    assert.equal(secondResponse.status, 200);

    const budgetsResponse = await request(`/budgets?month=${TEST_MONTH}`);
    assert.equal(budgetsResponse.status, 200);
    const matchingBudgets = budgetsResponse.data.data.filter(
      (budget) => budget.category === EXPENSE_CATEGORY
    );
    assert.equal(matchingBudgets.length, 1);
    assert.equal(matchingBudgets[0].monthlyLimit, 600);

    const dashboardResponse = await request(`/dashboard/summary?month=${TEST_MONTH}`);
    assert.equal(dashboardResponse.status, 200);
    const comparison = dashboardResponse.data.data.budgetComparison.find(
      (item) => item.category === EXPENSE_CATEGORY
    );
    assert.ok(comparison);
    assert.equal(comparison.spent, 150);
    assert.equal(comparison.remaining, 450);
    assert.equal(comparison.percentUsed, 25);
  });

  it('reverts transfer balances when the transfer is deleted', async () => {
    const response = await request(`/transactions/${transferId}`, { method: 'DELETE' });
    assert.equal(response.status, 200);
    created.transactions.delete(transferId);
    assert.equal((await getWallet(bankWallet._id)).balance, 1350);
    assert.equal((await getWallet(cashWallet._id)).balance, 200);
  });

  it('returns the expected validation and not-found statuses', async () => {
    for (const amount of [0, -1]) {
      const response = await request('/transactions', {
        method: 'POST',
        body: {
          type: 'expense',
          amount,
          category: `__test_invalid_amount__${RUN_ID}`,
          walletId: bankWallet._id,
          date: `${TEST_MONTH}-08`,
        },
      });
      assert.equal(response.status, 400);
    }

    for (const path of ['/wallets/invalid-id', '/transactions/invalid-id', '/budgets/invalid-id']) {
      const response = await request(path, { method: 'DELETE' });
      assert.equal(response.status, 400, `${path} should reject invalid ObjectIds`);
    }

    const invalidMonthResponse = await request('/dashboard/summary?month=2026-13');
    assert.equal(invalidMonthResponse.status, 400);

    const missingWalletResponse = await request(
      '/wallets/000000000000000000000000',
      { method: 'DELETE' }
    );
    assert.equal(missingWalletResponse.status, 404);

    const unknownRouteResponse = await request('/does-not-exist');
    assert.equal(unknownRouteResponse.status, 404);
  });
});
