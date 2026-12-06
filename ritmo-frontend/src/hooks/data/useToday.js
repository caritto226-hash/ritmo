import { useCallback, useEffect, useRef, useState } from "react";
import tasksService from "../../services/tasks.service";
import eventsService from "../../services/events.service";
import habitsService from "../../services/habits.service";
import expensesService from "../../services/expenses.service";
import { isEventDone, isHabitDone, isTaskDone } from "./todaySelectors";
import { usePageState } from "../../ui/shell/ShellContext";

// Fuentes del Inicio. Ningún GET acepta filtro de fechas: el día, la semana y el mes
// se calculan en el cliente (ver todaySelectors.js).
const SOURCES = {
  tasks: { load: tasksService.getAll, label: "tareas", empty: [] },
  events: { load: eventsService.getAll, label: "eventos", empty: [] },
  habits: { load: habitsService.getAll, label: "hábitos", empty: [] },
  habitStats: { load: habitsService.getStats, label: "racha de hábitos", empty: null },
  expenses: { load: () => expensesService.getAll(), label: "movimientos", empty: [] },
  reminders: { load: expensesService.getRecurrenceReminders, label: "pagos pendientes", empty: [] },
  recurrences: { load: expensesService.getRecurrences, label: "pagos recurrentes", empty: [] },
};

const ALL_SOURCES = Object.keys(SOURCES);
// El Disponible se calcula con los movimientos (financeSelectors → selectMonthSummary, hasta hoy).
const FINANCE_SOURCES = ["reminders", "expenses", "recurrences"];

const initialData = Object.fromEntries(ALL_SOURCES.map((key) => [key, SOURCES[key].empty]));

function apiMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

/**
 * Datos reales del Inicio (web) y Hoy (móvil) con sus mutaciones.
 * Los hábitos de cantidad o tiempo registran su avance real (+ 1, valor exacto o la meta completa),
 * igual que en el módulo de Hábitos; los de solo marcar se marcan y desmarcan.
 * Marcar una tarea o un hábito actualiza el estado local al instante (la esfera y los
 * resúmenes cambian sin recargar) y luego vuelve a pedir esa fuente. Confirmar un pago
 * vuelve a pedir los recordatorios: la tarjeta desaparece porque la API ya no la devuelve.
 * notify(message, type) muestra el aviso del shell.
 */
// Evento de ventana que lanza el shell al crear algo desde "Nueva actividad".
export const DATA_CHANGED_EVENT = "ritmo:data-changed";

export default function useToday({ notify } = {}) {
  const [data, setData] = usePageState("data:today", initialData);
  const [failed, setFailed] = usePageState("data:today-failed", []);
  const [loading, setLoading] = usePageState("data:today-loading", true);
  // Ya cargado en esta visita a la ruta: la página se volvió a montar al cruzar los 760 px.
  const restoredRef = useRef(!loading);
  const [pending, setPending] = useState({});
  const activeRef = useRef(true);
  const notifyRef = useRef(notify);

  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  const load = useCallback(async (keys = ALL_SOURCES) => {
    const results = await Promise.allSettled(keys.map((key) => SOURCES[key].load()));
    if (!activeRef.current) return;

    const loaded = {};
    const failedKeys = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") loaded[keys[index]] = result.value ?? SOURCES[keys[index]].empty;
      else failedKeys.push(keys[index]);
    });

    setData((current) => ({ ...current, ...loaded }));
    setFailed((current) => [...current.filter((key) => !keys.includes(key)), ...failedKeys]);
    setLoading(false);
  }, [setData, setFailed, setLoading]);

  useEffect(() => {
    activeRef.current = true;
    if (!restoredRef.current) load();

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") load();
    }

    // Algo se creó desde "Nueva actividad" (formularios del shell): vuelve a pedir los datos.
    function refresh() {
      load();
    }

    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener(DATA_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      activeRef.current = false;
      window.removeEventListener(DATA_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [load]);

  function setPendingKey(key, value) {
    setPending((current) => {
      const next = { ...current };
      if (value) next[key] = true;
      else delete next[key];
      return next;
    });
  }

  function patchItem(source, id, changes) {
    setData((current) => ({
      ...current,
      [source]: current[source].map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }));
  }

  async function toggleTask(task) {
    const key = `task-${task.id}`;
    if (pending[key]) return;
    const nextStatus = isTaskDone(task) ? "pendiente" : "completada";
    setPendingKey(key, true);
    patchItem("tasks", task.id, { status: nextStatus });
    try {
      await tasksService.changeStatus(task.id, nextStatus);
      // Una tarea recurrente crea la siguiente al completarse: se vuelve a pedir la lista.
      await load(["tasks"]);
    } catch (error) {
      patchItem("tasks", task.id, { status: task.status });
      notifyRef.current?.(apiMessage(error, `No se pudo actualizar "${task.title}".`), "error");
    } finally {
      setPendingKey(key, false);
    }
  }

  // Programado ↔ realizado, como en Eventos. Un evento repetido crea el siguiente al marcarse
  // realizado: se vuelve a pedir la lista.
  // nextStatus: "cancelado" para "No asistí" (ReviewCard; un estado propio queda en pendientes #38).
  async function toggleEvent(event, forcedStatus) {
    const key = `event-${event.id}`;
    if (pending[key]) return;
    const nextStatus = (typeof forcedStatus === "string" && forcedStatus) || (isEventDone(event) ? "programado" : "completado");
    setPendingKey(key, true);
    patchItem("events", event.id, { status: nextStatus });
    try {
      await eventsService.changeStatus(event.id, nextStatus);
      await load(["events"]);
    } catch (error) {
      patchItem("events", event.id, { status: event.status });
      notifyRef.current?.(apiMessage(error, `No se pudo actualizar "${event.title}".`), "error");
    } finally {
      setPendingKey(key, false);
    }
  }

  // Avance de hoy de un hábito: lo muestra al instante y luego vuelve a pedir los hábitos.
  // request() hace la llamada a la API. Devuelve true si salió bien (para cerrar las hojas).
  async function saveHabit(habit, local, request) {
    const key = `habit-${habit.id}`;
    if (pending[key]) return false;
    setPendingKey(key, true);
    patchItem("habits", habit.id, local);
    try {
      await request();
      // La racha cambia al cumplir (o desmarcar) un hábito: se vuelve a pedir con los hábitos.
      await load(["habits", "habitStats"]);
      return true;
    } catch (error) {
      patchItem("habits", habit.id, { status: habit.status, todayAmount: habit.todayAmount });
      notifyRef.current?.(apiMessage(error, `No se pudo actualizar "${habit.name}".`), "error");
      return false;
    } finally {
      setPendingKey(key, false);
    }
  }

  function localProgress(habit, amount) {
    const target = Number(habit.todayTarget ?? habit.goal) || 1;
    return { todayAmount: amount, status: amount >= target ? "completado" : "pendiente" };
  }

  // Pendiente ↔ cumplido (PATCH /status): "completado" lleva el avance a la meta y "pendiente" lo
  // vuelve a 0. En los de cantidad o tiempo, el Inicio solo lo usa para "Cumplí la meta" y para
  // desmarcar; el resto del avance va por incrementHabit y setHabitProgress, como en Hábitos.
  function toggleHabit(habit) {
    const target = Number(habit.todayTarget ?? habit.goal) || 1;
    const done = isHabitDone(habit);
    const nextStatus = done ? "pendiente" : "completado";
    const amount = done ? 0 : Math.max(Number(habit.todayAmount) || 0, target);
    return saveHabit(habit, { ...localProgress(habit, amount), status: nextStatus }, () => habitsService.changeStatus(habit.id, nextStatus));
  }

  // "+ 1" en un hábito de cantidad (PATCH /progress con delta: suma en la API, sin pisar otros toques).
  function incrementHabit(habit) {
    return saveHabit(habit, localProgress(habit, (Number(habit.todayAmount) || 0) + 1), () => habitsService.updateProgress(habit.id, { delta: 1 }));
  }

  // Valor exacto de hoy (HabitProgressSheet: Guardar, y Deshacer con 0).
  async function setHabitProgress(habit, amount) {
    const ok = await saveHabit(habit, localProgress(habit, amount), () => habitsService.updateProgress(habit.id, { amount }));
    if (ok) notifyRef.current?.(amount === 0 ? `"${habit.name}" volvió a 0 hoy.` : "Avance guardado.");
    return ok;
  }

  // Confirma por occurrenceId con la fecha real (Hoy, Ayer u Otra). Devuelve true si se
  // confirmó, para que la hoja se cierre solo en ese caso.
  async function confirmReminder(reminder, paidDate) {
    try {
      await expensesService.confirmRecurrenceOccurrence(reminder.occurrenceId, paidDate);
      notifyRef.current?.(`${Number(reminder.amount) > 0 ? "Ingreso recibido" : "Pago registrado"} en Movimientos.`);
      await load(FINANCE_SOURCES);
      return true;
    } catch (error) {
      notifyRef.current?.(apiMessage(error, "No se pudo confirmar el recordatorio"), "error");
      return false;
    }
  }

  // Detener = scope "future" (los vencidos siguen confirmables); Eliminar = scope "all".
  // La hoja de confirmar pide la confirmación antes de llegar aquí.
  async function cancelRecurrence(reminder, scope) {
    try {
      await expensesService.cancelRecurrence(reminder.recurrenceId, scope);
      notifyRef.current?.(scope === "future" ? "Se detuvieron las próximas fechas." : "Recurrente eliminado.");
      await load(FINANCE_SOURCES);
      return true;
    } catch (error) {
      notifyRef.current?.(apiMessage(error, "No se pudo eliminar la recurrencia"), "error");
      return false;
    }
  }

  const failedLabels = failed.map((key) => SOURCES[key].label);

  return {
    data,
    loading,
    failed,
    error: failedLabels.length > 0 ? `No se pudieron cargar: ${failedLabels.join(", ")}.` : "",
    isPending: (kind, id) => Boolean(pending[`${kind}-${id}`]),
    reload: load,
    toggleTask,
    toggleEvent,
    missEvent: (event) => toggleEvent(event, "cancelado"),
    toggleHabit,
    incrementHabit,
    setHabitProgress,
    confirmReminder,
    cancelRecurrence,
  };
}
