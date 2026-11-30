import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useShell } from "../../ui/shell/ShellContext";
import useToday from "../../hooks/data/useToday";
import useNow from "../../hooks/useNow";
import useWidgetLayout from "../../ui/widgets/useWidgetLayout";
import ConfirmPaymentSheet from "../../ui/domain/ConfirmPaymentSheet";
import HabitLogSheet from "../../ui/domain/HabitLogSheet";
import HabitProgressSheet from "../../ui/domain/HabitProgressSheet";
import { isCounterHabit, isHabitDone, selectHabitProgress } from "../../hooks/data/habitSelectors";
import {
  selectDayEvents,
  selectDayTasks,
  selectFinance,
  selectMarkedDates,
  selectMonthBalance,
  selectReminderGroups,
  selectRitmo,
  selectWeekExpenses,
} from "../../hooks/data/todaySelectors";
import { isTaskOverdue } from "../../hooks/data/taskSelectors";
import { toDateKey } from "../../utils/dates";
import { HOME_LAYOUT_KEY, MOBILE_DEFAULT, MOBILE_WIDGETS, WEB_DEFAULT, WEB_WIDGETS } from "./homeWidgets";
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
  const webLayout = useWidgetLayout({ storageKey, platform: "web", catalog: WEB_WIDGETS, defaults: WEB_DEFAULT, onError: notifyError });
  const mobileLayout = useWidgetLayout({ storageKey, platform: "mobile", catalog: MOBILE_WIDGETS, defaults: MOBILE_DEFAULT, onError: notifyError });

  const { data } = today;
  const todayKey = now.dateKey;
  const model = useMemo(() => ({
    todayKey,
    ritmo: selectRitmo(data, todayKey),
    tasks: selectDayTasks(data.tasks, todayKey),
    // Pendientes de días anteriores, de la más antigua a la más reciente. La tarjeta de Tareas
    // las suma a "por hacer", como Pagos y cobros con los vencidos; "Tu ritmo de hoy" no las cuenta.
    overdueTasks: data.tasks
      .filter((task) => isTaskOverdue(task, todayKey))
      .sort((a, b) => toDateKey(a.dueDate).localeCompare(toDateKey(b.dueDate))),
    events: selectDayEvents(data.events, todayKey),
    habits: data.habits,
    reminders: selectReminderGroups(data.reminders),
    finance: today.failed.includes("summary") ? null : selectFinance(data.summary),
    week: selectWeekExpenses(data.expenses, todayKey),
    monthBalance: selectMonthBalance(data.expenses, todayKey),
    markedDates: selectMarkedDates(data),
  }), [data, todayKey, today.failed]);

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
    editing,
    onToggleEditing: () => setEditing((value) => !value),
    onToggleTask: today.toggleTask,
    onToggleHabit: toggleHabit,
    isPending: today.isPending,
    onSettle: setConfirming,
    comingSoon,
  };

  return (
    <>
      {isWeb ? <HomeWeb {...shared} layout={webLayout} /> : <HomeMobile {...shared} layout={mobileLayout} />}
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
