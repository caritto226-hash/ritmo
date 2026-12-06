import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePageState, useShell, useShellRail } from "../../ui/shell/ShellContext";
import useCalendar from "../../hooks/data/useCalendar";
import useNow from "../../hooks/useNow";
import usePreferences from "../../hooks/usePreferences";
import {
  CALENDAR_KINDS,
  prepareCalendarData,
  selectCalendarDay,
  selectMonthLabels,
  selectMonthMarks,
} from "../../hooks/data/calendarSelectors";
import { addDays, daysInMonth, makeDateKey, parseDateKey } from "../../utils/dates";
import CalendarWeb from "./CalendarWeb";
import CalendarMobile from "./CalendarMobile";

// Pantalla de cada tipo al tocar una fila: tareas y eventos abren su detalle en ese día.
const OPEN_PATHS = { task: "/tasks", event: "/events", payment: "/expenses", habit: "/habits" };

function monthOf(dateKey) {
  const { year, month } = parseDateKey(dateKey);
  return { year, month };
}

/**
 * Calendario (ENTREGA_FASE3 3.9 y 4.7, versión reducida): vistas Mes y Día sobre lo que ya se
 * carga (tareas, eventos, recordatorios y recurrentes de pago, avance de hábitos), armado en el
 * cliente con calendarSelectors. Web (≥ 760 px): rejilla grande y panel del día. Móvil: mes con
 * puntos y lista del día. "Nueva actividad" (Fab, botón web y "Agregar…") abre sus formularios en
 * el día elegido. location.state.date (píldora "Calendario" de Tareas y Eventos) abre ese día.
 */
function CalendarPage() {
  const { isWeb, notify, openNewActivity, setActivityDate } = useShell();
  const { preferences } = usePreferences();
  const { weekStart } = preferences;
  const now = useNow();
  const todayKey = now.dateKey;
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedKey, setSelectedKey] = usePageState("selectedKey", location.state?.date || todayKey);
  const [visible, setVisible] = usePageState("month", monthOf(location.state?.date || todayKey));
  const [view, setView] = usePageState("view", "month");
  const [filter, setFilter] = usePageState("filter", "all");

  // Llegada con { date }: se abre ese día y se limpia el estado (volver atrás no lo repite).
  const askedDate = location.state?.date || null;
  useEffect(() => {
    if (!askedDate) return;
    setSelectedKey(askedDate);
    setVisible(monthOf(askedDate));
    navigate(location.pathname, { replace: true, state: null });
  }, [askedDate, setSelectedKey, setVisible, navigate, location.pathname]);

  useShellRail([
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Calendario", icon: "calendarDays", to: "/calendar" },
  ]);

  // "Nueva actividad" propone el día elegido mientras se está aquí.
  useEffect(() => {
    setActivityDate?.(selectedKey);
  }, [selectedKey, setActivityDate]);
  useEffect(() => () => setActivityDate?.(null), [setActivityDate]);

  // Avance de hábitos del mes visible, hasta hoy (el futuro no tiene registros).
  const monthStart = makeDateKey(visible.year, visible.month, 1);
  const monthEnd = makeDateKey(visible.year, visible.month, daysInMonth(visible.year, visible.month));
  const range = useMemo(() => ({ from: monthStart, to: monthEnd < todayKey ? monthEnd : todayKey }), [monthStart, monthEnd, todayKey]);
  const data = useCalendar({ notify, range });

  const prepared = useMemo(() => prepareCalendarData({
    tasks: data.tasks,
    events: data.events,
    reminders: data.reminders,
    recurrences: data.recurrences,
    habits: data.habits,
    habitLog: data.habitLog,
  }), [data.tasks, data.events, data.reminders, data.recurrences, data.habits, data.habitLog]);

  const marks = useMemo(() => selectMonthMarks(prepared, visible.year, visible.month, filter), [prepared, visible, filter]);
  const labels = useMemo(
    () => (isWeb ? selectMonthLabels(prepared, visible.year, visible.month, { filter, weekStart }) : null),
    [isWeb, prepared, visible, filter, weekStart],
  );
  const day = useMemo(() => selectCalendarDay(prepared, selectedKey, todayKey, filter), [prepared, selectedKey, todayKey, filter]);

  function selectDay(dateKey) {
    setSelectedKey(dateKey);
    setVisible(monthOf(dateKey));
  }

  // Cambiar de mes elige hoy si cae en ese mes; si no, el día 1.
  function moveMonth(step) {
    const index = visible.year * 12 + visible.month + step;
    const next = { year: Math.floor(index / 12), month: index % 12 };
    const today = monthOf(todayKey);
    setVisible(next);
    setSelectedKey(today.year === next.year && today.month === next.month ? todayKey : makeDateKey(next.year, next.month, 1));
  }

  function toggle(row) {
    if (row.kind === "task") {
      const task = data.tasks.find((item) => item.id === row.id);
      if (task) data.toggleTask(task, selectedKey);
    } else if (row.kind === "event") {
      const event = data.events.find((item) => item.id === row.id);
      if (event) data.toggleEvent(event);
    }
  }

  function open(row) {
    const path = OPEN_PATHS[row.kind];
    if (row.kind === "task" || row.kind === "event") navigate(path, { state: { date: selectedKey, openId: row.id } });
    else navigate(path);
  }

  const shared = {
    loading: data.loading,
    error: data.error,
    onRetry: data.reload,
    todayKey,
    selectedKey,
    year: visible.year,
    month: visible.month,
    weekStart,
    view,
    onViewChange: setView,
    filter,
    onFilterChange: setFilter,
    legendKinds: filter === "all" ? CALENDAR_KINDS : [filter],
    marks,
    labels,
    day,
    onSelectDay: selectDay,
    onPrevMonth: () => moveMonth(-1),
    onNextMonth: () => moveMonth(1),
    onPrevDay: () => selectDay(addDays(selectedKey, -1)),
    onNextDay: () => selectDay(addDays(selectedKey, 1)),
    onToday: () => selectDay(todayKey),
    onToggle: toggle,
    onOpen: open,
    isPending: (row) => data.isPending(row.kind, row.id),
    onAdd: openNewActivity,
  };

  return isWeb ? <CalendarWeb {...shared} /> : <CalendarMobile {...shared} />;
}

export default CalendarPage;
