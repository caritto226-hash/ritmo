import { CirclePill, MobilePageTitle } from "../../ui/shell/MobileShell";
import HabitRow from "../../ui/domain/HabitRow";
import NextReminderCard from "../../ui/domain/NextReminderCard";
import {
  getHabitTint,
  HABIT_LOG_WINDOW_DAYS,
  isHabitDone,
  selectHabitProgress,
  selectHabitWeekRate,
  selectNextReminder,
  selectTodaySummary,
  splitByToday,
} from "../../hooks/data/habitSelectors";
import { formatLongDate } from "../../utils/dates";
import HabitCalendar from "./HabitCalendar";
import { HABITS_PREVIEW } from "./habitsPreview";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import styles from "./HabitsMobile.module.css";

const HABIT_ICON_FALLBACK = "heart-pulse";

// "Domingo 15 de noviembre" → "domingo 15 de noviembre" (va en medio de la frase).
function dayPhrase(dateKey) {
  const text = formatLongDate(dateKey);
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * Hábitos móvil (Habitos.dc.html). La barra superior (menú, + Nuevo hábito, campana) la pone MainLayout.
 * Los anillos de la semana son el calendario: tocar un día anterior muestra y registra ese día
 * (habits ya llega con su avance); los futuros están bloqueados y los de hace más de 6 días son de
 * solo lectura (isEditable).
 */
// "0 días", "1 día", "12 días"; sin dato, "—".
function daysText(value) {
  if (value === null || value === undefined) return "—";
  return `${value} ${value === 1 ? "día" : "días"}`;
}

function HabitsMobile({
  dayWords,
  habits,
  todayHabits,
  history,
  stats,
  weekStart,
  log,
  selectedDate,
  isToday,
  isEditable,
  weekKeys,
  onSelectDate,
  loading,
  error,
  onRetry,
  now,
  onToggle,
  onIncrement,
  onAdjust,
  isPending,
  onOpen,
  onEdit,
  onCreate,
  onStats,
}) {
  const P = HABITS_PREVIEW;
  const todayKey = now.dateKey;
  const summary = selectTodaySummary(habits);
  const next = selectNextReminder(habits, now.hours);
  const groups = splitByToday(habits);
  const streak = stats?.streak ?? null;
  const weekRate = selectHabitWeekRate(todayHabits, history ?? log, todayKey, weekStart);
  const figures = [
    { label: "Racha", value: daysText(streak?.current) },
    { label: "Esta semana", value: weekRate.total ? `${weekRate.done} de ${weekRate.total}` : "—" },
    { label: "Mejor racha", value: daysText(streak?.best) },
  ];
  // "Agregar" recordatorio: abre el primer hábito sin hora; sin hábitos, "Nuevo hábito".
  const withoutTime = todayHabits.find((habit) => !habit.reminderTime);
  const addReminder = withoutTime ? () => onEdit(withoutTime) : onCreate;

  function renderRow(habit) {
    const progress = selectHabitProgress(habit);
    return (
      <HabitRow
        key={habit.id}
        name={habit.name}
        meta={habit.frequency}
        icon={habit.category?.icon || HABIT_ICON_FALLBACK}
        tint={getHabitTint(habit, "mobile", progress ? 28 : undefined)}
        fillTint={progress ? getHabitTint(habit, "mobile", 90) : undefined}
        done={isHabitDone(habit)}
        progress={progress}
        offDay={groups.offDay.includes(habit)}
        disabled={isPending(habit.id) || !isEditable}
        day={dayWords}
        onToggle={() => onToggle(habit)}
        onIncrement={() => onIncrement(habit)}
        onAdjust={() => onAdjust(habit)}
        onOpen={() => onOpen(habit)}
      />
    );
  }

  const subtitle = isToday
    ? `${summary.done} de ${summary.total} cumplidos hoy`
    : `${summary.done} de ${summary.total} cumplidos el ${dayPhrase(selectedDate)}`;

  return (
    <>
      <MobilePageTitle
        title="Mis hábitos"
        subtitle={subtitle}
        action={onStats ? <CirclePill icon="barChart" onClick={onStats}>Progreso</CirclePill> : null}
      />

      <dl className={styles.figures}>
        {figures.map((figure) => (
          <div key={figure.label} className={styles.figure}>
            <dt className={styles.figureLabel}>{figure.label}</dt>
            <dd className={styles.figureValue}>{figure.value}</dd>
          </div>
        ))}
      </dl>

      <section className={styles.calendarCard} aria-label="Semana de hábitos">
        <HabitCalendar
          todayHabits={todayHabits}
          log={log}
          weekKeys={weekKeys}
          todayKey={todayKey}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          previewWeek={P?.mobileWeek}
        />
      </section>

      {!isEditable && (
        <p role="status" className={styles.readonly}>
          Solo puedes ver este día. Los hábitos se registran hasta {HABIT_LOG_WINDOW_DAYS - 1} días atrás.
        </p>
      )}

      {error && !loading && (
        <ErrorState compact what="hábitos" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tus hábitos…" week rows={3} />
      ) : (
        <>
          <div className={styles.rows}>
            {groups.today.map(renderRow)}
            {groups.offDay.length > 0 && (
              <h2 className={styles.groupLabel}>{isToday ? "No toca hoy" : "No tocaba ese día"}</h2>
            )}
            {groups.offDay.map(renderRow)}
            {habits.length === 0 && todayHabits.length > 0 && (
              <EmptyState compact icon="flame" title="Tus hábitos empezaron después de este día." />
            )}
            {todayHabits.length === 0 && (
              <EmptyState
                icon="flame"
                title="Aún no tienes hábitos"
                message="Registra el primero y márcalo cada día."
                actions={[{ label: "Nuevo hábito", onClick: onCreate }]}
              />
            )}
          </div>

          <NextReminderCard
            variant="mobile"
            titleId="m-next"
            title={next?.label}
            empty={!next}
            onEdit={next ? () => onEdit(next.habit) : undefined}
            editLabel={next ? `Editar recordatorio de ${next.habit.name}` : undefined}
            onAdd={addReminder}
            addLabel={withoutTime ? `Agregar recordatorio a ${withoutTime.name}` : "Agregar recordatorio: nuevo hábito"}
          />
        </>
      )}
    </>
  );
}

export default HabitsMobile;
