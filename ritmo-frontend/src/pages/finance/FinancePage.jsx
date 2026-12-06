import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePageState, useShell, useShellRail } from "../../ui/shell/ShellContext";
import useFinance from "../../hooks/data/useFinance";
import useNow from "../../hooks/useNow";
import useCreateIntent from "../../hooks/useCreateIntent";
import usePreferences from "../../hooks/usePreferences";
import {
  filterMovements,
  formatMonthLabel,
  groupByDay,
  movementNote,
  normalizeText,
  selectCategoryShares,
  selectLastPaidByRecurrence,
  selectMonthComparison,
  selectMonthOptions,
  selectMonthSummary,
  selectScheduledThisMonth,
  selectSettledRecurrences,
  selectWeekSpending,
  TYPE_CHIPS,
  toMonthKey,
} from "../../hooks/data/financeSelectors";
import { selectReminderGroups } from "../../hooks/data/todaySelectors";
import { selectFinanceMessage } from "../../hooks/data/homeSummarySelectors";
import { NO_DATA } from "../../ui/designPreview";
import ConfirmPaymentSheet from "../../ui/domain/ConfirmPaymentSheet";
import MonthPickerSheet from "../../ui/domain/MonthPickerSheet";
import CategoryManager from "../../components/CategoryManager";
import { FINANCE_PREVIEW } from "./financePreview";
import { FEATURES, whenEnabled } from "../../constants/features";
import ExpenseFormModal from "./ExpenseFormModal";
import ExpenseDetailSheet from "./ExpenseDetailSheet";
import FinanceWeb from "./FinanceWeb";
import FinanceMobile from "./FinanceMobile";
import RecurrencesView from "./RecurrencesView";

/**
 * Finanzas: web (FinanzasWeb.dc.html, ≥ 760 px) y móvil (Finanzas.dc.html, < 760 px) en /expenses,
 * y Recurrentes (Recurrentes.dc.html) en /expenses/recurrences, con los mismos datos (useFinance)
 * y manejadores. La hoja de confirmar (Confirmar.dc.html) sirve a las dos vistas.
 * El mes elegido, su comparación con el anterior, la semana y "En qué gastas" se calculan con
 * GET /expenses (docs/pendientes.md #3); el Disponible del mes actual cuenta hasta hoy.
 */
function FinancePage({ view = "summary" }) {
  const { isWeb, notify, comingSoon } = useShell();
  const navigate = useNavigate();
  const now = useNow();
  const data = useFinance({ notify });
  const todayKey = now.dateKey;
  const currentMonth = toMonthKey(todayKey);

  const [monthKey, setMonthKey] = usePageState("monthKey", currentMonth);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [filter, setFilter] = usePageState("filter", { type: "all", categoryId: "" });
  const [query, setQuery] = usePageState("query", "");
  // "Ocultar saldo" es una preferencia del usuario (hooks/usePreferences.js).
  const { preferences, setPreference } = usePreferences();
  const hidden = preferences.hideBalance;
  const [form, setForm] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [managingCategories, setManagingCategories] = useState(false);

  useCreateIntent(() => setForm({ type: "expense" }));

  useShellRail([
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Resumen", icon: "wallet", to: "/expenses", end: true },
    { label: "Recurrentes", icon: "repeat", to: "/expenses/recurrences" },
    { label: "Categorías", icon: "tag", onClick: () => setManagingCategories(true) },
    ...whenEnabled(FEATURES.reports, { label: "Reportes", icon: "barChart", onClick: () => comingSoon("Reportes") }),
  ]);

  const { expenses, reminders, recurrences, categories } = data;
  const recurrenceById = useMemo(
    () => new Map(recurrences.map((recurrence) => [recurrence.recurrenceId, recurrence])),
    [recurrences],
  );
  const lastPaid = useMemo(() => selectLastPaidByRecurrence(expenses), [expenses]);
  const reminderGroups = selectReminderGroups(reminders);
  const sortedReminders = [...reminderGroups.out, ...reminderGroups.in];

  // Resumen del mes con la regla única del Disponible (la misma del Inicio): el mes actual cuenta
  // hasta hoy y lo que tiene fecha futura dentro del mes va aparte en scheduledThisMonth. Se
  // calcula con GET /expenses: /expenses/summary suma el mes completo (futuro incluido).
  const isCurrentMonth = monthKey === currentMonth;
  const monthSummary = selectMonthSummary(expenses, monthKey, isCurrentMonth ? todayKey : null);
  const monthName = formatMonthLabel(monthKey, "name");
  // "Disponible hoy" (ENTREGA_FASE3 3.6): el mes actual cuenta hasta hoy. "Programado este mes ·
  // Al cierre" solo en el mes actual y solo si hay movimientos con fecha futura en él. El aviso
  // (AlertPill) solo con saldo negativo del mes actual (kind "negative" de selectFinanceMessage).
  const scheduled = isCurrentMonth ? selectScheduledThisMonth(expenses, todayKey) : null;
  const message = isCurrentMonth ? selectFinanceMessage(monthSummary, { items: [] }, todayKey) : null;
  const balanceCard = {
    title: isCurrentMonth ? "Disponible hoy" : `Disponible en ${monthName}`,
    ...monthSummary,
    comparison: selectMonthComparison(expenses, monthKey, monthSummary.balance),
    scheduledThisMonth: scheduled,
    scheduledLine: scheduled && scheduled.items.length > 0
      ? { scheduled: scheduled.total, atClose: monthSummary.balance + scheduled.total }
      : null,
    alert: message?.kind === "negative" ? message.text : null,
  };

  const monthOptions = selectMonthOptions(expenses, todayKey).map((value) => ({ value, label: formatMonthLabel(value) }));
  // Chips de categoría: las activas, sin repetir la etiqueta de un chip de tipo (la categoría
  // "Ingresos" ya la cubre el chip "Ingresos", como en el mockup).
  const typeLabels = new Set(TYPE_CHIPS.map((chip) => normalizeText(chip.label)));
  const activeCategories = categories.filter((category) => (
    category.isActive !== false && !typeLabels.has(normalizeText(category.name).trim())
  ));
  // La lista muestra solo los movimientos del mes elegido; los chips y la búsqueda filtran dentro de él.
  const movements = filterMovements(expenses, { monthKey, type: filter.type, categoryId: filter.categoryId, query, todayKey });
  const isFiltering = filter.type !== "all" || Boolean(filter.categoryId) || Boolean(query.trim());
  // Texto de la lista vacía: filtros sin resultados en el mes, mes sin movimientos o ningún movimiento.
  let emptyText;
  const createHint = isWeb ? "con «Nuevo movimiento»" : "con el botón +";
  if (filter.type === "scheduled" && !filter.categoryId && !query.trim()) emptyText = `No hay movimientos programados en ${monthName}.`;
  else if (isFiltering) emptyText = `No hay movimientos con estos filtros en ${monthName}.`;
  else if (expenses.length > 0) emptyText = `No hay movimientos en ${monthName}. Registra uno ${createHint}, o elige otro mes.`;
  else emptyText = `Aún no tienes movimientos. Registra el primero ${createHint}.`;

  // Nota bajo el concepto (web). En la vista previa, un medio de pago del mockup según el id.
  function noteFor(expense) {
    const note = movementNote(expense, recurrenceById);
    if (note && expense.recurrenceId) return note;
    if (FINANCE_PREVIEW) {
      const methods = FINANCE_PREVIEW.paymentMethods;
      return methods[Math.abs(Number(expense.id) || 0) % methods.length];
    }
    return note || NO_DATA;
  }

  function toggleHidden() {
    setPreference("hideBalance", !hidden);
  }

  function openReminder(reminder) {
    setSheet({ reminder, recurrence: recurrenceById.get(reminder.recurrenceId) || null });
  }

  const detailExpense = expenses.find((expense) => expense.id === detailId) || null;

  const shared = {
    loading: data.loading,
    error: data.error,
    onRetry: data.reload,
    today: todayKey,
    monthLabel: formatMonthLabel(monthKey, isWeb ? "long" : "short"),
    onPickMonth: () => setMonthPickerOpen(true),
    balance: balanceCard,
    hidden,
    onToggleHidden: toggleHidden,
    week: selectWeekSpending(expenses, todayKey, preferences.weekStart),
    shares: selectCategoryShares(expenses, monthKey, isCurrentMonth ? todayKey : ""),
    monthName,
    reminders: sortedReminders,
    reminderTotals: { out: reminderGroups.outTotal, in: reminderGroups.inTotal },
    groups: groupByDay(movements, todayKey),
    emptyText,
    noteFor,
    categories: activeCategories,
    filter,
    onFilter: setFilter,
    query,
    onQuery: setQuery,
    isFiltering,
    onResetFilters: () => {
      setFilter({ type: "all", categoryId: "" });
      setQuery("");
    },
    onCreate: (type, recurring = false) => setForm({ type, recurring }),
    onCategories: () => setManagingCategories(true),
    onSettle: openReminder,
    onOpenMovement: (expense) => setDetailId(expense.id),
    onRecurrences: () => navigate("/expenses/recurrences"),
  };

  return (
    <>
      {view === "recurrences" ? (
        <RecurrencesView
          isWeb={isWeb}
          loading={data.loading}
          error={data.error}
          onRetry={data.reload}
          today={todayKey}
          reminders={sortedReminders}
          settled={selectSettledRecurrences(recurrences, reminders)}
          lastPaid={lastPaid}
          onBack={() => navigate("/expenses")}
          onCreate={() => setForm({ type: "expense", recurring: true })}
          onOpenReminder={openReminder}
          onOpenRecurrence={(recurrence) => setSheet({ reminder: null, recurrence })}
        />
      ) : isWeb ? (
        <FinanceWeb {...shared} />
      ) : (
        <FinanceMobile {...shared} />
      )}

      {sheet && !form && (
        <ConfirmPaymentSheet
          key={sheet.reminder?.occurrenceId ?? `recurrence-${sheet.recurrence?.recurrenceId}`}
          reminder={sheet.reminder}
          recurrence={sheet.recurrence}
          lastPaidDate={lastPaid.get((sheet.reminder || sheet.recurrence).recurrenceId)}
          onClose={() => setSheet(null)}
          onConfirm={data.confirmReminder}
          onCancel={data.cancelRecurrence}
          onEdit={sheet.recurrence
            ? () => {
                setSheet(null);
                setForm({ recurrence: sheet.recurrence });
              }
            : undefined}
        />
      )}

      {detailExpense && !form && (
        <ExpenseDetailSheet
          key={detailExpense.id}
          expense={detailExpense}
          onClose={() => setDetailId(null)}
          onEdit={(expense) => {
            setDetailId(null);
            setForm({ expense });
          }}
          onDuplicate={data.duplicateMovement}
          onDelete={data.deleteMovement}
        />
      )}

      {form && (
        <ExpenseFormModal
          mode={form}
          categories={categories}
          onClose={() => setForm(null)}
          onSubmit={data.saveMovement}
          onCategoriesChanged={data.reloadCategories}
        />
      )}

      {managingCategories && (
        <CategoryManager
          module="finance"
          categories={categories}
          onClose={() => setManagingCategories(false)}
          onChanged={async () => {
            setFilter((current) => (current.categoryId ? { type: "all", categoryId: "" } : current));
            await data.reloadCategories();
          }}
        />
      )}

      <MonthPickerSheet
        open={monthPickerOpen}
        options={monthOptions}
        value={monthKey}
        note="Meses con movimientos registrados. El resumen de meses anteriores se calcula con tus movimientos."
        onChange={setMonthKey}
        onClose={() => setMonthPickerOpen(false)}
      />
    </>
  );
}

export default FinancePage;
