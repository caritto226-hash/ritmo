import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card, { CardHeader } from "../../ui/primitives/Card";
import PillButton from "../../ui/primitives/PillButton";
import HabitCard from "../../ui/domain/HabitCard";
import NextReminderCard from "../../ui/domain/NextReminderCard";
import ProgressRing from "../../ui/charts/ProgressRing";
import HeatMap from "../../ui/charts/HeatMap";
import Icon from "../../ui/icons/Icon";
import {
  HABIT_LOG_WINDOW_DAYS,
  appliesToday as appliesTodayOf,
  formatHabitMeta,
  getHabitTint,
  isHabitDone,
  selectCardWeek,
  selectHabitProgress,
  selectHabitWeekKeys,
  selectHabitWeekRate,
  selectHeatCells,
  selectHeatKeys,
  selectNextReminder,
  selectMissingMessage,
  selectTodaySummary,
  selectWeekLetters,
  splitByToday,
} from "../../hooks/data/habitSelectors";
import HabitCalendar from "./HabitCalendar";
import { HABITS_PREVIEW } from "./habitsPreview";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import styles from "./HabitsWeb.module.css";

const HABIT_ICON_FALLBACK = "heart-pulse";

const days = (count) => `${count} ${count === 1 ? "día" : "días"}`;

/**
 * Hábitos web (HabitosWeb.dc.html). El calendario de la semana (HabitCalendar, fuera del mockup)
 * va arriba de las tarjetas: las tarjetas, "Cumplidos" y la tarjeta del día siguen el día elegido
 * (habits ya llega con su avance). Los recordatorios, la semana de cada tarjeta y la constancia son
 * siempre de hoy (todayHabits).
 */
function HabitsWeb({
  dayWords,
  habits,
  todayHabits,
  log,
  history,
  stats,
  selectedDate,
  isToday,
  isEditable,
  weekKeys: calendarWeekKeys,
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
  weekStart,
}) {
  const P = HABITS_PREVIEW;
  const todayKey = now.dateKey;
  const summary = selectTodaySummary(habits);
  const todaySummary = selectTodaySummary(todayHabits);
  const weekKeys = selectHabitWeekKeys(todayKey, weekStart);
  const next = selectNextReminder(todayHabits, now.hours);
  const groups = splitByToday(habits);

  // Rachas de GET /habits/stats: la de hoy ya cuenta si el día está cumplido.
  const streakById = new Map((stats?.habits ?? []).map((entry) => [entry.habitId, entry.streak]));

  function renderCard(habit) {
    const done = isHabitDone(habit);
    const offDay = groups.offDay.includes(habit);
    // La semana de la tarjeta es la de hoy: sale del hábito con el avance de hoy.
    const todayHabit = todayHabits.find((item) => item.id === habit.id) || habit;
    const week = selectCardWeek(todayHabit, weekKeys, todayKey, history);
    const doneDays = week.filter((day) => day.value >= 1).length;
    const applicableDays = week.filter((day) => day.value !== null && day.key <= todayKey).length;
    const habitStreak = streakById.get(habit.id);
    return (
      <HabitCard
        key={habit.id}
        name={habit.name}
        frequency={formatHabitMeta(habit)}
        icon={habit.category?.icon || HABIT_ICON_FALLBACK}
        tint={getHabitTint(habit, "web")}
        done={done}
        progress={selectHabitProgress(habit)}
        offDay={offDay}
        streak={habitStreak ? days(habitStreak.current) : null}
        week={week}
        weekLabel={`Esta semana: ${doneDays} de ${applicableDays} ${applicableDays === 1 ? "día cumplido" : "días cumplidos"}; hoy ${!appliesTodayOf(todayHabit) ? "no toca" : isHabitDone(todayHabit) ? "cumplido" : "pendiente"}`}
        disabled={isPending(habit.id) || !isEditable}
        day={dayWords}
        onToggle={() => onToggle(habit)}
        onIncrement={() => onIncrement(habit)}
        onAdjust={() => onAdjust(habit)}
        onOpen={() => onOpen(habit)}
      />
    );
  }

  // Cifras de la semana y las rachas: siempre de hoy. Los deltas solo salen cuando hay con qué
  // compararlos ("+1": hoy ya sumó a la racha; "récord": la racha actual es la mejor).
  const streak = stats?.streak ?? null;
  const weekRate = selectHabitWeekRate(todayHabits, history, todayKey, weekStart);
  // Sin deltas "—" (4.5): "0 días · Racha", "0/1 hoy · Cumplidos", "1 de 5 · Esta semana".
  const titleStats = [
    { value: streak ? days(streak.current) : null, label: "Racha" },
    { value: `${summary.done}/${summary.total}`, delta: isToday ? "hoy" : dayWords.title.toLowerCase(), label: "Cumplidos" },
    { value: weekRate.total ? `${weekRate.done} de ${weekRate.total}` : null, label: "Esta semana" },
    { value: streak ? days(streak.best) : null, label: "Mejor racha" },
  ];
  // "Agregar" recordatorio: abre el primer hábito sin hora; sin hábitos, "Nuevo hábito".
  const withoutTime = todayHabits.find((habit) => !habit.reminderTime);
  // Tarjeta punteada "Agregar un hábito" si sobra una celda en la rejilla de 2.
  const cardCount = groups.today.length + groups.offDay.length;
  const showAddCard = todayHabits.length > 0 && cardCount % 2 === 1 && groups.offDay.length === 0;

  const heatCells = selectHeatCells(todayHabits, history, selectHeatKeys(todayKey, weekStart), todayKey);
  const activeDays = heatCells.filter((cell) => !cell.future && cell.level > 0).length;

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Hábitos" }]}
          title="Mis hábitos"
          stats={titleStats}
          actions={onStats ? <PillButton icon="barChart" onClick={onStats}>Estadísticas</PillButton> : null}
        />
      </ShellTitle>

      {error && !loading && (
        <ErrorState compact what="hábitos" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tus hábitos…" week rows={3} />
      ) : (
        <div className={styles.layout}>
          <div className={styles.main}>
            <Card aria-label="Calendario de la semana" className={styles.calendar}>
              <HabitCalendar
                todayHabits={todayHabits}
                log={log}
                weekKeys={calendarWeekKeys}
                todayKey={todayKey}
                selectedDate={selectedDate}
                onSelectDate={onSelectDate}
                previewWeek={P?.mobileWeek}
              />
            </Card>

            {!isEditable && (
              <p role="status" className={styles.readonly}>
                Solo puedes ver este día. Los hábitos se registran hasta {HABIT_LOG_WINDOW_DAYS - 1} días atrás.
              </p>
            )}

            <div className={styles.cards}>
              {groups.today.map(renderCard)}
              {groups.offDay.length > 0 && (
                <h2 className={styles.groupLabel}>{isToday ? "No toca hoy" : "No tocaba ese día"}</h2>
              )}
              {groups.offDay.map(renderCard)}
              {showAddCard && (
                <button type="button" className={styles.addCard} onClick={onCreate}>
                  <Icon name="plus" size={22} strokeWidth={1.8} />
                  Agregar un hábito
                </button>
              )}
              {habits.length === 0 && todayHabits.length > 0 && (
                <Card className={styles.emptyCard}>
                  <EmptyState compact icon="flame" title="Tus hábitos empezaron después de este día." />
                </Card>
              )}
              {todayHabits.length === 0 && (
                <Card className={styles.emptyCard}>
                  <EmptyState
                    icon="flame"
                    title="Aún no tienes hábitos"
                    message="Registra el primero y márcalo cada día."
                    actions={[{ label: "Nuevo hábito", onClick: onCreate }]}
                  />
                </Card>
              )}
            </div>
          </div>

          <div className={styles.side}>
            <Card variant="ritmo" aria-labelledby="h-hoy" className={styles.today}>
              <div aria-hidden="true" className={styles.blobLime} />
              <div aria-hidden="true" className={styles.blobTeal} />
              <h2 id="h-hoy" className={styles.todayTitle}>{dayWords.title}</h2>
              <ProgressRing
                done={summary.done}
                total={summary.total}
                ariaLabel={`${summary.done} de ${summary.total} hábitos cumplidos ${dayWords.label}`}
              />
              <p className={styles.todayMsg}>{selectMissingMessage(habits)}</p>
            </Card>

            <Card aria-labelledby="h-const" className={styles.const}>
              <CardHeader titleId="h-const" title="Constancia" meta="Últimas 5 semanas" className={styles.cardHeader} />
              <HeatMap
                letters={selectWeekLetters(weekStart)}
                cells={heatCells}
                ariaLabel={`Mapa de constancia de las últimas 5 semanas: ${activeDays} ${activeDays === 1 ? "día" : "días"} con hábitos cumplidos; hoy ${todaySummary.done} de ${todaySummary.total}`}
              />
            </Card>

            <NextReminderCard
              variant="web"
              titleId="h-next"
              title={next?.label}
              empty={!next}
              onEdit={next ? () => onEdit(next.habit) : undefined}
              editLabel={next ? `Editar recordatorio de ${next.habit.name}` : undefined}
              onAdd={withoutTime ? () => onEdit(withoutTime) : onCreate}
              addLabel={withoutTime ? `Agregar recordatorio a ${withoutTime.name}` : "Agregar recordatorio: nuevo hábito"}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default HabitsWeb;
