import { useCallback, useEffect, useRef, useState } from "react";
import tasksService from "../../services/tasks.service";
import eventsService from "../../services/events.service";
import habitsService from "../../services/habits.service";
import expensesService from "../../services/expenses.service";
import { isEventDone, isTaskDone } from "./todaySelectors";
import { isDailyTask } from "./taskSelectors";
import { DATA_CHANGED_EVENT } from "./useToday";
import { usePageState } from "../../ui/shell/ShellContext";

// Fuentes del Calendario: las mismas que ya usan Tareas, Eventos, Hábitos y Finanzas. Ninguna
// filtra por fecha (el endpoint /calendar?from&to queda para después): el mes se arma en el
// cliente (calendarSelectors.js). El avance de hábitos (habit_completions) se pide para el mes
// visible con GET /habits/progress.
const SOURCES = {
  tasks: { load: tasksService.getAll, label: "tareas", empty: [] },
  events: { load: eventsService.getAll, label: "eventos", empty: [] },
  habits: { load: habitsService.getAll, label: "hábitos", empty: [] },
  reminders: { load: expensesService.getRecurrenceReminders, label: "pagos pendientes", empty: [] },
  recurrences: { load: expensesService.getRecurrences, label: "pagos recurrentes", empty: [] },
};

const ALL_SOURCES = Object.keys(SOURCES);
const initialData = Object.fromEntries(ALL_SOURCES.map((key) => [key, SOURCES[key].empty]));

function apiMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

/**
 * Datos de /calendar con las mismas mutaciones que Tareas y Eventos: marcar una tarea (en modo
 * diario, solo el día que se mira) y marcar un evento como realizado. Pagos y hábitos se ven,
 * pero se registran en su pantalla. range: { from, to } del avance de hábitos (el mes visible,
 * hasta hoy). Vuelve a pedir todo al recuperar el foco o cuando el shell crea algo.
 */
export default function useCalendar({ notify, range } = {}) {
  const [data, setData] = usePageState("data:calendar", initialData);
  const [habitLog, setHabitLog] = usePageState("data:calendar-habit-log", []);
  const [failed, setFailed] = usePageState("data:calendar-failed", []);
  const [loading, setLoading] = usePageState("data:calendar-loading", true);
  const restoredRef = useRef(!loading);
  const [pending, setPending] = useState({});
  const activeRef = useRef(true);
  const notifyRef = useRef(notify);
  const logRequestRef = useRef(0);
  const from = range?.from;
  const to = range?.to;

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
    setFailed((current) => [...current.filter((key) => !keys.includes(key) && key !== "habitLog"), ...failedKeys]);
    setLoading(false);
  }, [setData, setFailed, setLoading]);

  // Avance de hábitos del mes visible. Solo se aplica la última respuesta (cambiar rápido de mes).
  const loadHabitLog = useCallback(async () => {
    if (!from || !to || from > to) {
      setHabitLog([]);
      return;
    }
    const request = ++logRequestRef.current;
    try {
      const log = await habitsService.getProgress(from, to);
      if (activeRef.current && request === logRequestRef.current) {
        setHabitLog(log ?? []);
        setFailed((current) => current.filter((key) => key !== "habitLog"));
      }
    } catch {
      if (activeRef.current && request === logRequestRef.current) {
        setFailed((current) => (current.includes("habitLog") ? current : [...current, "habitLog"]));
      }
    }
  }, [from, to, setHabitLog, setFailed]);

  useEffect(() => {
    activeRef.current = true;
    if (!restoredRef.current) load();

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") load();
    }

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

  useEffect(() => {
    loadHabitLog();
  }, [loadHabitLog]);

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

  // Tarea completa (pendiente ↔ completada) o, en modo diario con rango, solo dateKey (#34).
  async function toggleTask(task, dateKey) {
    const key = `task-${task.id}`;
    if (pending[key]) return;
    setPendingKey(key, true);
    try {
      if (isDailyTask(task)) {
        const days = task.completedDays || [];
        const done = !days.includes(dateKey);
        patchItem("tasks", task.id, { completedDays: done ? [...days, dateKey].sort() : days.filter((day) => day !== dateKey) });
        await tasksService.setDay(task.id, dateKey, done);
      } else {
        const nextStatus = isTaskDone(task) ? "pendiente" : "completada";
        patchItem("tasks", task.id, { status: nextStatus });
        await tasksService.changeStatus(task.id, nextStatus);
      }
      await load(["tasks"]);
    } catch (error) {
      patchItem("tasks", task.id, { status: task.status, completedDays: task.completedDays });
      notifyRef.current?.(apiMessage(error, `No se pudo actualizar "${task.title}".`), "error");
    } finally {
      setPendingKey(key, false);
    }
  }

  async function toggleEvent(event) {
    const key = `event-${event.id}`;
    if (pending[key]) return;
    const nextStatus = isEventDone(event) ? "programado" : "completado";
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

  const labels = failed.map((key) => (key === "habitLog" ? "avance de hábitos" : SOURCES[key].label));

  return {
    ...data,
    habitLog,
    loading,
    error: labels.length > 0 ? `No se pudieron cargar: ${labels.join(", ")}.` : "",
    reload: () => Promise.all([load(), loadHabitLog()]),
    isPending: (kind, id) => Boolean(pending[`${kind}-${id}`]),
    toggleTask,
    toggleEvent,
  };
}
