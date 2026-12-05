const test = require('node:test');
const assert = require('node:assert/strict');
const { pool } = require('../src/config/mysql');
const { summarizeMonth } = require('../src/utils/month-summary');
const expensesRepository = require('../src/modules/expenses/expenses.repository');

const today = '2026-12-05';

// Movimientos del mes como los devuelve MySQL (DECIMAL llega como texto).
const monthRows = [
	{ id: 1, concept: 'Sueldo', amount: '2000000.00', expenseDate: '2026-12-01' },
	{ id: 2, concept: 'Mercado', amount: '-150000.00', expenseDate: '2026-12-03' },
	{ id: 3, concept: 'Almuerzo', amount: '-20000.00', expenseDate: today },
	{ id: 4, concept: 'Arriendo', amount: '-900000.00', expenseDate: '2026-12-20' },
	{ id: 5, concept: 'Prima', amount: '500000.00', expenseDate: '2026-12-15' },
];

test('summarizeMonth: un movimiento de fecha futura no cuenta en el disponible', () => {
	const summary = summarizeMonth(monthRows, today);
	assert.equal(summary.income, 2000000);
	assert.equal(summary.expenses, 170000);
	assert.equal(summary.balance, 1830000);
	assert.deepEqual(
		{ total: summary.scheduledThisMonth.total, income: summary.scheduledThisMonth.income, expenses: summary.scheduledThisMonth.expenses },
		{ total: -400000, income: 500000, expenses: 900000 },
	);
	// Lo programado va por fecha; lo de hoy cuenta como "hasta hoy".
	assert.deepEqual(summary.scheduledThisMonth.items.map((item) => item.id), [5, 4]);
});

test('summarizeMonth: mes sin movimientos', () => {
	assert.deepEqual(summarizeMonth([], today), {
		income: 0,
		expenses: 0,
		balance: 0,
		scheduledThisMonth: { total: 0, income: 0, expenses: 0, items: [] },
	});
});

test('getMonthlySummaryByUser: pide el mes del usuario y separa lo futuro', async (t) => {
	const calls = [];
	t.mock.method(pool, 'query', async (sql, values) => {
		calls.push({ sql, values });
		return [monthRows.map((row) => ({ ...row, categoryId: 1, categoryName: 'General' }))];
	});

	const summary = await expensesRepository.getMonthlySummaryByUser(7, today);

	assert.equal(calls.length, 1);
	assert.deepEqual(calls[0].values, [7, today, today]);
	assert.match(calls[0].sql, /deleted_at IS NULL/);
	assert.equal(summary.balance, 1830000);
	assert.equal(summary.scheduledThisMonth.items.length, 2);
	assert.equal(summary.scheduledThisMonth.items[0].category.name, 'General');
});
