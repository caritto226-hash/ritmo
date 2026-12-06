import { useState } from "react";
import { useShell, useShellRail } from "../../ui/shell/ShellContext";
import useHabits from "../../hooks/data/useHabits";
import useNow from "../../hooks/useNow";
import useCreateIntent from "../../hooks/useCreateIntent";
import usePreferences from "../../hooks/usePreferences";
import { FEATURES, whenEnabled } from "../../constants/features";
import { isHabitDone, selectDayWords, selectHabitProgress } from "../../hooks/data/habitSelectors";
import HabitProgressSheet from "../../ui/domain/HabitProgressSheet";
import ConfirmSheet from "../../ui/domain/ConfirmSheet";
import HabitFormModal from "./HabitFormModal";
import HabitDetailSheet from "./HabitDetailSheet";
import HabitsWeb from "./HabitsWeb";
import HabitsMobile from "./HabitsMobile";

/**
 * Hábitos: web (HabitosWeb.dc.html, ≥ 760 px) y móvil (Habitos.dc.html, < 760 px) con los mismos
 * datos (GET /habits) y manejadores. Hábitos v2: solo marcar (check), cantidad ("+ 1" suma con
 * PATCH /habits/:id/progress) y tiempo; la cifra de los dos últimos y "Registrar tiempo" abren
 * HabitProgressSheet (Guardar fija el valor de hoy y Deshacer lo vuelve a 0).
 */
function HabitsPage() {
  const { isWeb, notify, comingSoon } = useShell();
  const { weekStart } = usePreferences().preferences;
  const now = useNow();
  const data = useHabits({ notify, todayKey: now.dateKey, weekStart });
  const [form, setForm] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [progressId, setProgressId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  useCreateIntent(() => setForm({ habit: null }));

  useShellRail([
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Hábitos de hoy", icon: "check", to: "/habits" },
    {
      label: "Recordatorios",
      icon: "bell",
      onClick: () => document.getElementById("h-rec")?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "center" }),
    },
    ...whenEnabled(FEATURES.journal, { label: "Mi journal", icon: "journal", onClick: () => comingSoon("Mi journal") }),
  ]);

  const detailHabit = data.habits.find((habit) => habit.id === detailId) || null;
  const progressHabit = data.habits.find((habit) => habit.id === progressId) || null;
  const progress = progressHabit ? selectHabitProgress(progressHabit) : null;
  const dayWords = selectDayWords(data.selectedDate, now.dateKey);
  const confirmHabit = data.habits.find((habit) => habit.id === confirmId) || null;

  // Marcar cumplido un día anterior pide confirmación antes de guardar (desmarcar, "+ 1" y la hoja
  // de avance no). Devuelve true para que la hoja de detalle se cierre y se abra la confirmación.
  async function toggleHabit(habit) {
    if (!data.isToday && data.isEditable && !isHabitDone(habit)) {
      setConfirmId(habit.id);
      return true;
    }
    return data.toggleHabit(habit);
  }

  const shared = {
    dayWords,
    habits: data.habits,
    todayHabits: data.todayHabits,
    log: data.log,
    history: data.history,
    stats: data.stats,
    selectedDate: data.selectedDate,
    isToday: data.isToday,
    isEditable: data.isEditable,
    weekKeys: data.weekKeys,
    onSelectDate: data.selectDate,
    loading: data.loading,
    error: data.error,
    onRetry: data.reload,
    now,
    onToggle: toggleHabit,
    onIncrement: data.incrementHabit,
    onAdjust: (habit) => setProgressId(habit.id),
    isPending: data.isPending,
    onOpen: (habit) => setDetailId(habit.id),
    onEdit: (habit) => setForm({ habit }),
    onCreate: () => setForm({ habit: null }),
    // "Estadísticas" (web) / "Progreso" (móvil): ocultos mientras la bandera habitStats esté apagada.
    onStats: FEATURES.habitStats ? () => comingSoon(isWeb ? "Estadísticas" : "Progreso") : undefined,
    weekStart,
  };

  return (
    <>
      {isWeb ? <HabitsWeb {...shared} /> : <HabitsMobile {...shared} />}

      {detailHabit && !form && !progressHabit && !confirmHabit && (
        <HabitDetailSheet
          key={detailHabit.id}
          habit={detailHabit}
          onClose={() => setDetailId(null)}
          onEdit={(habit) => {
            setDetailId(null);
            setForm({ habit });
          }}
          onDuplicate={data.duplicateHabit}
          onDelete={data.deleteHabit}
          onToggle={toggleHabit}
          onAdjust={(habit) => setProgressId(habit.id)}
          day={dayWords}
          editable={data.isEditable}
        />
      )}

      {progressHabit && progress && (
        <HabitProgressSheet
          key={progressHabit.id}
          name={progressHabit.name}
          type={progress.type}
          count={progress.count}
          goal={progress.goal}
          unitLabel={progress.unitLabel}
          onSave={(amount) => data.setHabitProgress(progressHabit, amount)}
          onUndo={() => data.setHabitProgress(progressHabit, 0)}
          onClose={() => setProgressId(null)}
          day={dayWords}
        />
      )}

      {confirmHabit && (
        <ConfirmSheet
          key={confirmHabit.id}
          question="¿De verdad cumpliste este hábito ese día?"
          detail={`${confirmHabit.name} · ${dayWords.title.toLowerCase()}`}
          confirmLabel="Sí, lo cumplí"
          onConfirm={() => data.toggleHabit(confirmHabit)}
          onClose={() => setConfirmId(null)}
        />
      )}

      {form && (
        <HabitFormModal
          habit={form.habit}
          categories={data.categories}
          onClose={() => setForm(null)}
          onSubmit={data.saveHabit}
          onCategoriesChanged={data.reloadCategories}
        />
      )}
    </>
  );
}

export default HabitsPage;
