import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import habitsService from "../../services/habits.service";
import categoriesService from "../../services/categories.service";
import { isHabitDone } from "./todaySelectors";
import { getGoalType, HABIT_LOG_WINDOW_DAYS, isEditableDate, selectHeatKeys, withDayProgress } from "./habitSelectors";
import { selectWeekDays } from "./taskSelectors";
import { toDateKey } from "../../utils/dates";
import { usePageState } from "../../ui/shell/ShellContext";

function apiMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

// La API devuelve la hora como "HH:mm:ss"; el formulario y la API trabajan con "HH:mm".
function timeOf(value) {
  return value ? String(value).slice(0, 5) : null;
}

/**
 * Datos reales de Hábitos (GET /habits y las categorías de hábitos) con sus mutaciones.
 * Marcar o desmarcar hoy (PATCH /habits/:id/status) y "+ 1" (PATCH /habits/:id/progress) actualizan
 * la lista local al instante y luego vuelven a pedirla; el Inicio la vuelve a pedir al abrirse, así que
 * su esfera ya llega con el cambio. Crear, editar, duplicar y eliminar también vuelven a pedir la
 * lista. notify(message, type) muestra el aviso del shell.
 *
 * Día elegido (calendario de la semana): selectedDate arranca en hoy (todayKey). Con un día anterior,
 * habits trae el avance de ese día (GET /habits/progress de su semana según weekStart, hasta hoy como máximo)
 * y marcar, "+ 1" y la hoja de avance envían esa fecha. Se registra hasta 6 días atrás
 * (HABIT_LOG_WINDOW_DAYS): más antiguos se ven, pero no se cambian (isEditable). Con un día anterior,
 * habits solo trae los hábitos que ya existían ese día. todayHabits es siempre la lista de hoy.
 */
export default function useHabits({ notify, todayKey, weekStart = "monday" } = {}) {
  const [habits, setHabits] = usePageState("data:habits", []);
  const [categories, setCategories] = usePageState("data:habits-categories", []);
  const [loading, setLoading] = usePageState("data:habits-loading", true);
  const [error, setError] = usePageState("data:habits-error", "");
  // null = hoy, así el día elegido sigue a la medianoche sin quedarse en el día anterior.
  const [selectedDate, setSelectedDate] = usePageState("data:habits-date", null);
  const [log, setLog] = usePageState("data:habits-log", []);
  // Historial de las 5 semanas del mapa de constancia (también la semana de cada tarjeta y
  // "Esta semana") y las rachas de GET /habits/stats.
  const [history, setHistory] = usePageState("data:habits-history", []);
  const [stats, setStats] = usePageState("data:habits-stats", null);
  // Ya cargado en esta visita a la ruta: la página se volvió a montar al cruzar los 760 px.
  const restoredRef = useRef(!loading);
  const [pending, setPending] = useState({});
  const activeRef = useRef(true);
  const notifyRef = useRef(notify);
  const progressRequestRef = useRef(0);
  const rangeRef = useRef(null);

  const day = todayKey && selectedDate && selectedDate < todayKey ? selectedDate : todayKey;
  const isToday = !todayKey || day === todayKey;
  const isEditable = isToday || isEditableDate(day, todayKey);
  const weekKeys = useMemo(() => (day ? selectWeekDays(day, weekStart) : []), [day, weekStart]);
  const rangeFrom = weekKeys[0];
  const rangeTo = weekKeys.length ? (weekKeys[6] < todayKey ? weekKeys[6] : todayKey) : undefined;

  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  const loadHabits = useCallback(async () => {
    try {
      const data = await habitsService.getAll();
      if (!activeRef.current) return;
      setHabits(data ?? []);
      setError("");
    } catch (loadError) {
      if (activeRef.current) setError(apiMessage(loadError, "No se pudieron cargar los hábitos."));
    }
  }, [setHabits, setError]);

  const loadCategories = useCallback(async () => {
    try {
      const data = await categoriesService.getAll("habits");
      if (activeRef.current) setCategories(data ?? []);
    } catch {
      // Sin categorías la pantalla funciona igual: los hábitos traen su propia categoría.
    }
  }, [setCategories]);

  const load = useCallback(async () => {
    const [habitsResult, categoriesResult] = await Promise.allSettled([
      habitsService.getAll(),
      categoriesService.getAll("habits"),
    ]);
    if (!activeRef.current) return;
    const loadError = habitsResult.status === "rejected"
      ? apiMessage(habitsResult.reason, "No se pudieron cargar los hábitos.")
      : "";
    setHabits((current) => (habitsResult.status === "fulfilled" ? habitsResult.value ?? [] : current));
    setCategories((current) => (categoriesResult.status === "fulfilled" ? categoriesResult.value ?? [] : current));
    setError(loadError);
    setLoading(false);
  }, [setHabits, setCategories, setError, setLoading]);

  // Avance de la semana visible. Solo se aplica la última respuesta (cambiar rápido de semana).
  const loadProgress = useCallback(async () => {
    const range = rangeRef.current;
    if (!range) return;
    const request = ++progressRequestRef.current;
    try {
      const data = await habitsService.getProgress(range.from, range.to);
      if (activeRef.current && request === progressRequestRef.current) setLog(data ?? []);
    } catch (progressError) {
      if (activeRef.current && request === progressRequestRef.current) {
        notifyRef.current?.(apiMessage(progressError, "No se pudo cargar el avance de esos días."), "error");
      }
    }
  }, [setLog]);

  useEffect(() => {
    rangeRef.current = rangeFrom && rangeTo ? { from: rangeFrom, to: rangeTo } : null;
    loadProgress();
  }, [loadProgress, rangeFrom, rangeTo]);

  // Historial (desde el inicio de la semana de hace 4 semanas hasta hoy) y rachas. Si fallan, la
  // pantalla sigue con lo que tenía: son cifras de apoyo, no la lista de hábitos.
  const historyFrom = todayKey ? selectHeatKeys(todayKey, weekStart)[0] : null;
  const loadInsights = useCallback(async () => {
    if (!historyFrom) return;
    const [historyResult, statsResult] = await Promise.allSettled([
      habitsService.getProgress(historyFrom, todayKey),
      habitsService.getStats(),
    ]);
    if (!activeRef.current) return;
    if (historyResult.status === "fulfilled") setHistory(historyResult.value ?? []);
    if (statsResult.status === "fulfilled") setStats(statsResult.value ?? null);
  }, [historyFrom, todayKey, setHistory, setStats]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const refresh = useCallback(
    () => Promise.all([loadHabits(), loadProgress(), loadInsights()]),
    [loadHabits, loadProgress, loadInsights],
  );

  useEffect(() => {
    activeRef.current = true;
    if (!restoredRef.current) load();

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") refresh();
    }

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      activeRef.current = false;
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [load, refresh]);

  function setPendingId(id, value) {
    setPending((current) => {
      const next = { ...current };
      if (value) next[id] = true;
      else delete next[id];
      return next;
    });
  }

  function patchHabit(id, changes) {
    setHabits((current) => current.map((habit) => (habit.id === id ? { ...habit, ...changes } : habit)));
  }

  // Fecha que se envía a la API: ninguna para hoy (la API usa hoy) o el día elegido.
  const dateArg = isToday ? undefined : day;

  // Cambio al instante del día elegido (hoy en la lista, un día anterior en el registro de la semana).
  // Devuelve cómo deshacerlo si la API falla.
  function applyLocal(habit, amount) {
    const target = Number(habit.todayTarget ?? habit.goal) || 1;
    if (isToday) {
      patchHabit(habit.id, { todayAmount: amount, status: amount >= target ? "completado" : "pendiente" });
      return () => patchHabit(habit.id, { todayAmount: habit.todayAmount, status: habit.status });
    }
    const previousLog = log;
    setLog((current) => {
      const rest = current.filter((row) => !(row.habitId === habit.id && toDateKey(row.date) === day));
      return amount > 0 ? [...rest, { habitId: habit.id, date: day, amount, target }] : rest;
    });
    return () => setLog(previousLog);
  }

  // Se registra hasta 6 días atrás; más antiguos se ven, pero no se cambian.
  function canEdit() {
    if (isEditable) return true;
    notifyRef.current?.(`Solo puedes registrar hasta ${HABIT_LOG_WINDOW_DAYS - 1} días atrás.`, "error");
    return false;
  }

  // Pendiente ↔ cumplido en el día elegido, para todos los tipos: "completado" lleva el avance a la
  // meta y "pendiente" lo vuelve a 0 (así "✓ Completo" reinicia el conteo). Devuelve true si salió bien.
  async function toggleHabit(habit) {
    if (pending[habit.id] || !canEdit()) return false;
    const nextStatus = isHabitDone(habit) ? "pendiente" : "completado";
    const target = Number(habit.todayTarget ?? habit.goal) || 1;
    setPendingId(habit.id, true);
    const undo = applyLocal(habit, nextStatus === "completado" ? Math.max(Number(habit.todayAmount) || 0, target) : 0);
    try {
      await habitsService.changeStatus(habit.id, nextStatus, dateArg);
      await refresh();
      return true;
    } catch (statusError) {
      undo();
      notifyRef.current?.(apiMessage(statusError, `No se pudo actualizar "${habit.name}".`), "error");
      return false;
    } finally {
      setPendingId(habit.id, false);
    }
  }

  // Avance del día elegido en hábitos de cantidad o tiempo. "+ 1" suma en la API (delta, atómico) y
  // muestra el cambio al instante; al llegar a la meta el hábito queda cumplido.
  async function incrementHabit(habit) {
    if (pending[habit.id] || !canEdit()) return false;
    setPendingId(habit.id, true);
    const undo = applyLocal(habit, (Number(habit.todayAmount) || 0) + 1);
    try {
      await habitsService.updateProgress(habit.id, { delta: 1, ...(dateArg && { date: dateArg }) });
      await refresh();
      return true;
    } catch (progressError) {
      undo();
      notifyRef.current?.(apiMessage(progressError, `No se pudo actualizar "${habit.name}".`), "error");
      return false;
    } finally {
      setPendingId(habit.id, false);
    }
  }

  // Valor exacto del día elegido (hoja de avance: Guardar, y Deshacer con 0). Devuelve true si salió bien.
  async function setHabitProgress(habit, amount) {
    if (pending[habit.id] || !canEdit()) return false;
    setPendingId(habit.id, true);
    try {
      await habitsService.updateProgress(habit.id, { amount, ...(dateArg && { date: dateArg }) });
      notifyRef.current?.(amount === 0 ? `"${habit.name}" volvió a 0 ${isToday ? "hoy" : "ese día"}.` : "Avance guardado.");
      await refresh();
      return true;
    } catch (progressError) {
      notifyRef.current?.(apiMessage(progressError, `No se pudo actualizar "${habit.name}".`), "error");
      return false;
    } finally {
      setPendingId(habit.id, false);
    }
  }

  // Días de la semana (days manda; la API genera la etiqueta de frequency), tipo de meta, meta y
  // unidad. Solo marcar no lleva meta ni unidad; tiempo no lleva unidad. Lanza el error para que
  // el formulario lo muestre sin cerrarse.
  async function saveHabit(form, original) {
    const goalType = form.goalType;
    const payload = {
      name: form.name,
      days: form.days,
      goalType,
      goal: goalType === "check" ? null : Number(form.goal),
      unit: goalType === "count" ? form.unit.trim() || null : null,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      reminderTime: form.reminderTime || null,
    };
    try {
      if (original) await habitsService.update(original.id, payload);
      else await habitsService.create(payload);
    } catch (saveError) {
      throw new Error(apiMessage(saveError, "No se pudo guardar el hábito"), { cause: saveError });
    }
    notifyRef.current?.(original ? "Hábito actualizado." : "Hábito creado.");
    await loadHabits();
  }

  // Igual que antes: el recordatorio se copia solo si la categoría todavía lo permite (si no, la
  // copia fallaría).
  async function duplicateHabit(habit) {
    try {
      await habitsService.create({
        // 92 + " (copia)" = 100, el máximo que admite el nombre del hábito.
        name: `${habit.name.slice(0, 92)} (copia)`,
        days: habit.days,
        goalType: getGoalType(habit),
        goal: habit.goal ?? null,
        unit: habit.unit ?? null,
        categoryId: habit.categoryId ?? null,
        reminderTime: habit.reminderTime
          && categories.find((category) => category.id === habit.categoryId)?.isRecurring
          ? timeOf(habit.reminderTime)
          : null,
      });
      notifyRef.current?.("Hábito duplicado.");
      await loadHabits();
      return true;
    } catch (duplicateError) {
      notifyRef.current?.(apiMessage(duplicateError, "No se pudo duplicar el hábito"), "error");
      return false;
    }
  }

  async function deleteHabit(habit) {
    try {
      await habitsService.remove(habit.id);
      notifyRef.current?.("Hábito eliminado.");
      await loadHabits();
      return true;
    } catch (deleteError) {
      notifyRef.current?.(apiMessage(deleteError, "No se pudo eliminar el hábito"), "error");
      return false;
    }
  }

  // Después de crear o editar categorías se recargan también los hábitos (traen nombre y color).
  async function reloadCategories() {
    await Promise.all([loadCategories(), loadHabits()]);
  }

  const dayHabits = useMemo(
    () => (todayKey ? withDayProgress(habits, log, day, todayKey) : habits),
    [habits, log, day, todayKey],
  );

  // Elegir un día (los futuros no se pueden). Hoy se guarda como null.
  function selectDate(key) {
    if (!todayKey || !key || key > todayKey) return;
    setSelectedDate(key === todayKey ? null : key);
  }

  return {
    habits: dayHabits,
    todayHabits: habits,
    log,
    history,
    stats,
    selectedDate: day,
    isToday,
    isEditable,
    weekKeys,
    selectDate,
    categories,
    loading,
    error,
    // "Reintentar" de ErrorState.
    reload: load,
    isPending: (id) => Boolean(pending[id]),
    toggleHabit,
    incrementHabit,
    setHabitProgress,
    saveHabit,
    duplicateHabit,
    deleteHabit,
    reloadCategories,
  };
}
