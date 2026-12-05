// Regla única del resumen del mes (la misma del frontend: financeSelectors.js →
// selectMonthSummary(expenses, month, today) y selectScheduledThisMonth).
// - income / expenses / balance: solo movimientos con fecha hasta hoy (incluido).
// - scheduledThisMonth: los de fecha posterior a hoy dentro del mes, aparte: total neto
//   (ingresos − gastos), ingresos, gastos (en positivo) e items ordenados por fecha.
// expenses: movimientos del mes actual (sin eliminados), con expenseDate "YYYY-MM-DD" y amount.

function amountOf(expense) {
	return Number(expense.amount) || 0;
}

function dateKeyOf(expense) {
	return String(expense.expenseDate || '').slice(0, 10);
}

function sumByType(list) {
	let income = 0;
	let spent = 0;
	list.forEach((expense) => {
		const amount = amountOf(expense);
		if (amount > 0) income += amount;
		else spent += Math.abs(amount);
	});
	return { income, expenses: spent };
}

function summarizeMonth(expenses, today) {
	const untilToday = expenses.filter((expense) => dateKeyOf(expense) <= today);
	const scheduled = expenses
		.filter((expense) => dateKeyOf(expense) > today)
		.sort((a, b) => dateKeyOf(a).localeCompare(dateKeyOf(b)));
	const current = sumByType(untilToday);
	const future = sumByType(scheduled);

	return {
		income: current.income,
		expenses: current.expenses,
		balance: current.income - current.expenses,
		scheduledThisMonth: {
			total: future.income - future.expenses,
			income: future.income,
			expenses: future.expenses,
			items: scheduled,
		},
	};
}

module.exports = { summarizeMonth };
