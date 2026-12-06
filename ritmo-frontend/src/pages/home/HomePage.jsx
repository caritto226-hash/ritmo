import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePageState, useShell } from "../../ui/shell/ShellContext";
import useToday from "../../hooks/data/useToday";
import useNow from "../../hooks/useNow";
import useWidgetLayout from "../../ui/widgets/useWidgetLayout";
import ConfirmPaymentSheet from "../../ui/domain/ConfirmPaymentSheet";
import HabitLogSheet from "../../ui/domain/HabitLogSheet";
import HabitProgressSheet from "../../ui/domain/HabitProgressSheet";
import { isCounterHabit, isHabitDone, selectCounterHabit, selectHabitProgress } from "../../hooks/data/habitSelectors";
import StreakSheet from "./StreakSheet";
import {
  selectDayEvents,
  selectDayTasks,
  selectFinance,
  selectMarkedDates,
  selectMonthBalance,
  selectReminderGroups,
  selectRitmo,
  selectVisibleReminders,
} from "../../hooks/data/todaySelectors";
import { isTaskOverdue } from "../../hooks/data/taskSelectors";
import { selectMonthSummary, selectScheduledThisMonth, selectWeekSpending, toMonthKey } from "../../hooks/data/financeSelectors";
import { isEventPastUnmarked, markPastUnmarked } from "../../hooks/data/eventSelectors";
import {
  selectDuePayments,
  selectFinanceMessage,
  selectPendingEvents,
  selectPendingHabits,
  selectPendingTasks,
  selectRitmoSummaryLine,
  summarizeDay,
} from "../../hooks/data/homeSummarySelectors";
import usePreferences from "../../hooks/usePreferences";
import { toDateKey } from "../../utils/dates";
import {
  HOME_LAYOUT_KEY,
  MOBILE_DEFAULT,
  MOBILE_INTRODUCED,
  MOBILE_WIDGETS,
  WEB_DEFAULT,
  WEB_INTRODUCED,
  WEB_LAYOUT_PLATFORM,
  WEB_WIDGETS,
} from "./homeWidgets";
import HomeWeb from "./HomeWeb";
import HomeMobile from "./HomeMobile";

/**
 * Inicio (web, ≥ 760 px) y Hoy (móvil, < 760 px): misma ruta, mismos datos y manejadores.
 * El ✓ de un pago abre la hoja de confirmación (Hoy, Ayer u Otra) en lugar de confirmar
 * sin fecha, que era el error de paidDate del dashboard anterior.
 * El ✓ de un hábito de cantidad o tiempo sin cumplir abre HabitLogSheet (+ 1, cumplí la meta u
 * otra cantidad) en lugar de dar la meta por cumplida; "Otra cantidad" abre HabitProgressSheet,
 * igual que en Hábitos. Los de solo marcar, y los ya cumplidos, se marcan o vuelven a 0 al tocarlos.
 */
function HomePage() {
  const { profile, isWeb, notify, comingSoon } = useShell();
  const location = useLocation();
  const navigate = useNavigate();
  const now = useNow();
  const today = useToday({ notify });
  const [editing, setEditing] = useState(false);
  const [customizeKey, setCustomizeKey] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [loggingId, setLoggingId] = useState(null);
  const [adjustingId, setAdjustingId] = useState(null);
  const [streakOpen, setStreakOpen] = useState(false);

  // "Personalizar el inicio" desde Ajustes llega con state { customize: true }: entra al modo
  // Personalizar una vez por navegación y luego se limpia el state.
  if (location.state?.customize && customizeKey !== location.key) {
    setCustomizeKey(location.key);
    setEditing(true);
  }

  useEffect(() => {
    if (!location.state?.customize) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const notifyError = useCallback((message) => notify(message, "error"), [notify]);
  const storageKey = profile?.id ? HOME_LAYOUT_KEY(profile.id) : null;
  const webLayout = useWidgetLayout({ storageKey, platform: WEB_LAYOUT_PLATFORM, catalog: WEB_WIDGETS, defaults: WEB_DEFAULT, introduced: WEB_INTRODUCED, onError: notifyError });
  const mobileLayout = useWidgetLayout({ storageKey, platform: "mobile", catalog: MOBILE_WIDGETS, defaults: MOBILE_DEFAULT, introduced: MOBILE_INTRODUCED, onError: notifyError });

  const { data } = today;
  const todayKey = now.dateKey;
  // Día elegido en "Semana" (y en la Agenda y el Calendario web): cambia Tareas y Eventos.
  const [selectedKey, setSelectedKey] = usePageState("home.selectedKey", todayKey);
  const { preferences } = usePreferences();
  const { weekStart, paymentsVisibleFrom } = preferences;
  const nowHours = now.hours;
  const model = useMemo(() => {
    const overdueTasks = data.tasks
      .filter((task) => isTaskOverdue(task, todayKey))
      .sort((a, b) => toDateKey(a.dueDate).localeCompare(toDateKey(b.dueDate)));
    // Disponible hasta hoy (misma regla que Finanzas); lo de días futuros del mes, aparte.
    const finance = today.failed.includes("expenses")
      ? null
      : selectFinance(selectMonthSummary(data.expenses, toMonthKey(todayKey), todayKey));
    const payments = summarizeDay(
      (key) => selectDuePayments(data.reminders, key, todayKey, paymentsVisibleFrom),
      todayKey,
      todayKey,
    );
    const ritmo = selectRitmo(data, todayKey);
    const visibleReminders = selectReminderGroups(selectVisibleReminders(data.reminders, todayKey, paymentsVisibleFrom));
    return {
      todayKey,
      weekStart,
      ritmo,
      // Frase de "Tu ritmo", la misma en web y móvil.
      summaryLine: selectRitmoSummaryLine(ritmo, overdueTasks.length, visibleReminders),
      tasks: selectDayTasks(data.tasks, todayKey),
      // Pendientes de días anteriores, de la más antigua a la más reciente. "Tu ritmo de hoy" no
      // las cuenta; overdueCount es para el texto "N vencida(s) de días anteriores".
      overdueTasks,
      overdueCount: overdueTasks.length,
      events: markPastUnmarked(selectDayEvents(data.events, todayKey), todayKey, nowHours),
      // Eventos que pasaron sin marcar (de cualquier día), el más reciente primero: ReviewCard
      // compacta del widget Eventos web (4.2). Un cancelado ("No asistí") ya no cuenta.
      reviewEvents: data.events
        .filter((event) => isEventPastUnmarked(event, todayKey, nowHours))
        .sort((a, b) => (toDateKey(b.eventDate) || "").localeCompare(toDateKey(a.eventDate) || "")),
      habits: data.habits,
      // Todos los pagos y cobros pendientes (widgets de Pagos) y los que cuentan según
      // paymentsVisibleFrom (frase del resumen y widget de Finanzas).
      reminders: selectReminderGroups(data.reminders),
      visibleReminders,
      finance,
      scheduledThisMonth: selectScheduledThisMonth(data.expenses, todayKey),
      financeMessage: selectFinanceMessage(finance, payments, todayKey),
      week: selectWeekSpending(data.expenses, todayKey, weekStart),
      monthBalance: selectMonthBalance(data.expenses, todayKey),
      markedDates: selectMarkedDates(data),
      // Racha global (GET /habits/stats; null si no cargó) y el hábito de conteo de la burbuja "agua".
      streak: data.habitStats?.streak ?? null,
      counterHabit: selectCounterHabit(data.habits),
      // Resúmenes de los widgets: lo pendiente (lo más urgente primero) o, si hoy no queda nada,
      // lo de mañana. Tareas y Eventos siguen el día elegido; Hábitos y Finanzas son siempre de hoy.
      summaries: {
        tasks: summarizeDay((key) => selectPendingTasks(data.tasks, key, todayKey), selectedKey, todayKey),
        events: summarizeDay((key) => selectPendingEvents(data.events, key), selectedKey, todayKey),
        habits: summarizeDay((key) => selectPendingHabits(data.habits, key, todayKey), todayKey, todayKey),
        payments,
      },
    };
  }, [data, todayKey, nowHours, selectedKey, today.failed, weekStart, paymentsVisibleFrom]);

  // Las hojas buscan el hábito en los datos actuales para mostrar el avance ya guardado.
  const loggingHabit = data.habits.find((habit) => habit.id === loggingId) || null;
  const adjustingHabit = data.habits.find((habit) => habit.id === adjustingId) || null;
  const loggingProgress = loggingHabit ? selectHabitProgress(loggingHabit) : null;
  const adjustingProgress = adjustingHabit ? selectHabitProgress(adjustingHabit) : null;

  function toggleHabit(habit) {
    if (isCounterHabit(habit) && !isHabitDone(habit)) {
      setLoggingId(habit.id);
      return;
    }
    today.toggleHabit(habit);
  }

  const shared = {
    model,
    data,
    now,
    firstName: profile?.name?.trim().split(/\s+/)[0] || "",
    loading: today.loading,
    error: today.error,
    onRetry: () => today.reload(),
    editing,
    onToggleEditing: () => setEditing((value) => !value),
    selectedKey,
    onSelectDay: setSelectedKey,
    onToggleTask: today.toggleTask,
    onToggleEvent: today.toggleEvent,
    onMissEvent: today.missEvent,
    onOverdue: () => navigate("/tasks", { state: { focusOverdue: true } }),
    onToggleHabit: toggleHabit,
    // Hoja de Hábitos (móvil): + suma uno y la cifra o el reloj abren HabitProgressSheet.
    onIncrementHabit: today.incrementHabit,
    onAdjustHabit: (habit) => setAdjustingId(habit.id),
    onOpenStreak: () => setStreakOpen(true),
    // Una hoja de HomePage (registrar un hábito o confirmar un pago) está sobre la de pendientes.
    sheetOnTop: Boolean(loggingHabit || adjustingHabit || confirming),
    isPending: today.isPending,
    onSettle: setConfirming,
    comingSoon,
  };

  return (
    <>
      {isWeb ? <HomeWeb {...shared} layout={webLayout} /> : <HomeMobile {...shared} layout={mobileLayout} />}
      <StreakSheet open={streakOpen} stats={data.habitStats} habits={data.habits} onClose={() => setStreakOpen(false)} />
      {confirming && (
        <ConfirmPaymentSheet
          key={confirming.occurrenceId}
          reminder={confirming}
          onClose={() => setConfirming(null)}
          onConfirm={today.confirmReminder}
          onCancel={today.cancelRecurrence}
        />
      )}
      {loggingHabit && loggingProgress && (
        <HabitLogSheet
          key={loggingHabit.id}
          name={loggingHabit.name}
          progress={loggingProgress}
          onIncrement={() => today.incrementHabit(loggingHabit)}
          onComplete={() => today.toggleHabit(loggingHabit)}
          onAdjust={() => {
            setLoggingId(null);
            setAdjustingId(loggingHabit.id);
          }}
          onClose={() => setLoggingId(null)}
        />
      )}
      {adjustingHabit && adjustingProgress && (
        <HabitProgressSheet
          key={adjustingHabit.id}
          name={adjustingHabit.name}
          type={adjustingProgress.type}
          count={adjustingProgress.count}
          goal={adjustingProgress.goal}
          unitLabel={adjustingProgress.unitLabel}
          onSave={(amount) => today.setHabitProgress(adjustingHabit, amount)}
          onUndo={() => today.setHabitProgress(adjustingHabit, 0)}
          onClose={() => setAdjustingId(null)}
        />
      )}
    </>
  );
}

export default HomePage;
