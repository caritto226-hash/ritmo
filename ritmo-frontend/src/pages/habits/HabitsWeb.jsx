import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card, { CardHeader } from "../../ui/primitives/Card";
import PillButton from "../../ui/primitives/PillButton";
import HabitCard from "../../ui/domain/HabitCard";
import NextReminderCard from "../../ui/domain/NextReminderCard";
import ProgressRing from "../../ui/charts/ProgressRing";
import HeatMap from "../../ui/charts/HeatMap";
import ReminderLine from "../../ui/charts/ReminderLine";
import {
  DAY_LETTERS as LETTERS,
  HABIT_LOG_WINDOW_DAYS,
  appliesToday as appliesTodayOf,
  formatHabitMeta,
  getHabitTint,
  getHeatLevel,
  getTodayMessage,
  isHabitDone,
  selectCardWeek,
  selectHabitProgress,
  selectHabitWeekKeys,
  selectHeatKeys,
  selectNextReminder,
  selectReminderLine,
  selectTodaySummary,
  splitByToday,
} from "../../hooks/data/habitSelectors";
import { formatHourLabel } from "../../utils/dates";
import HabitCalendar from "./HabitCalendar";
import { HABITS_PREVIEW } from "./habitsPreview";
import styles from "./HabitsWeb.module.css";

const HABIT_ICON_FALLBACK = "heart-pulse";

// "Recordatorios cada 3 horas" del mockup (vista previa): ya tomados según el conteo real del
// primer hábito de cantidad (0 si no hay ninguno).
function previewReminderLine(nowHours, count) {
  const pos = (hours) => 4 + ((hours - 7) / 12) * 92;
  return {
    progress: Math.min(92, Math.max(0, pos(nowHours) - 4)),
    points: HABITS_PREVIEW.reminders.times.map((hours, index) => {
      const past = hours <= nowHours;
      return {
        key: String(hours),
        left: pos(hours),
        label: formatHourLabel(hours),
        state: past ? (index < count / 2 ? "done" : "missed") : "upcoming",
        ariaLabel: formatHourLabel(hours),
      };
    }),
  };
}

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
  selectedDate,
  isToday,
  isEditable,
  weekKeys: calendarWeekKeys,
  onSelectDate,
  loading,
  error,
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
  const todaySummary = selectTodaySummary(todayHabits);
  const weekKeys = selectHabitWeekKeys(todayKey);
  const next = selectNextReminder(todayHabits, now.hours);
  const groups = splitByToday(habits);

  function renderCard(habit) {
    const index = habits.indexOf(habit);
    const done = isHabitDone(habit);
    const offDay = groups.offDay.includes(habit);
    // La semana de la tarjeta es la de hoy: sale del hábito con el avance de hoy.
    const todayHabit = todayHabits.find((item) => item.id === habit.id) || habit;
    const week = selectCardWeek(todayHabit, weekKeys, todayKey, P?.weeks[index % P.weeks.length]);
    const doneDays = week.filter((day) => day.value >= 1).length;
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
        streak={P ? `${P.streaks[index % P.streaks.length] + (done ? 1 : 0)} días` : null}
        week={week}
        weekNoData={!P}
        weekLabel={P
          ? `Esta semana: ${doneDays} de 7 días cumplidos`
          : `Esta semana: hoy ${!appliesTodayOf(todayHabit) ? "no toca" : isHabitDone(todayHabit) ? "cumplido" : "pendiente"}; los días anteriores, próximamente`}
        disabled={isPending(habit.id) || !isEditable}
        day={dayWords}
        onToggle={() => onToggle(habit)}
        onIncrement={() => onIncrement(habit)}
        onAdjust={() => onAdjust(habit)}
        onOpen={() => onOpen(habit)}
      />
    );
  }

  const titleStats = [
    { value: P?.stats.streak ?? null, delta: P?.stats.streakDelta ?? null, deltaTone: "positive", label: "Días de racha" },
    { value: `${summary.done}/${summary.total}`, delta: isToday ? "hoy" : dayWords.title.toLowerCase(), label: "Cumplidos" },
    { value: P?.stats.week ?? null, delta: P?.stats.weekDelta ?? null, deltaTone: "positive", label: "Esta semana" },
    { value: P?.stats.best ?? null, delta: P?.stats.bestDelta ?? null, label: "Mejor racha" },
  ];

  const firstCount = todayHabits.map(selectHabitProgress).find((progress) => progress?.type === "count");
  const line = P ? previewReminderLine(now.hours, firstCount?.count ?? 0) : selectReminderLine(todayHabits, now.hours);
  const reminderCount = line.points.length;
  const reminderMeta = P
    ? P.reminders.meta
    : reminderCount === 0
      ? "Sin recordatorios"
      : `${reminderCount} ${reminderCount === 1 ? "hora" : "horas"} con recordatorio`;

  const heatKeys = selectHeatKeys(todayKey);
  const pastCount = heatKeys.filter((key) => key < todayKey).length;
  const heatCells = heatKeys.map((key, index) => {
    if (key < todayKey) return { key, level: P ? P.heat[P.heat.length - pastCount + index] ?? 0 : null };
    if (key === todayKey) return { key, level: getHeatLevel(todaySummary), today: true };
    return { key, future: true };
  });

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Hábitos" }]}
          title="Mis hábitos"
          stats={titleStats}
          actions={
            <>
              <PillButton icon="barChart" onClick={onStats}>Estadísticas</PillButton>
              <PillButton variant="primary" icon="plus" onClick={onCreate}>Nuevo hábito</PillButton>
            </>
          }
        />
      </ShellTitle>

      {error && <p role="alert" className={styles.alert}>{error}</p>}

      {loading ? (
        <p role="status" className={styles.loading}>Cargando tus hábitos…</p>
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
              {habits.length === 0 && todayHabits.length > 0 && (
                <Card className={styles.emptyCard}>
                  <p className={styles.empty}>Tus hábitos empezaron después de este día.</p>
                </Card>
              )}
              {todayHabits.length === 0 && (
                <Card className={styles.emptyCard}>
                  <h2 className={styles.emptyTitle}>Aún no tienes hábitos</h2>
                  <p className={styles.empty}>Registra el primero y márcalo cada día.</p>
                  <PillButton variant="primary" icon="plus" onClick={onCreate}>Nuevo hábito</PillButton>
                </Card>
              )}
            </div>

            <Card aria-labelledby="h-rec">
              <CardHeader titleId="h-rec" title="Recordatorios de hoy" meta={reminderMeta} className={styles.cardHeader} />
              <ReminderLine
                points={line.points}
                progress={line.progress}
                ariaLabel={reminderCount === 0
                  ? "Sin recordatorios hoy"
                  : `Recordatorios de hoy: ${line.points.map((point) => point.ariaLabel).join("; ")}`}
                emptyText="Agrega una hora de recordatorio a un hábito para verla aquí."
              />
            </Card>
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
              <p className={styles.todayMsg}>{getTodayMessage(summary)}</p>
            </Card>

            <Card aria-labelledby="h-const" className={styles.const}>
              <CardHeader titleId="h-const" title="Constancia" meta="Últimas 5 semanas" className={styles.cardHeader} />
              <HeatMap
                letters={LETTERS}
                cells={heatCells}
                noData={!P}
                ariaLabel={P
                  ? "Mapa de constancia: la mayoría de días con 3 o 4 hábitos cumplidos"
                  : `Mapa de constancia: hoy ${todaySummary.done} de ${todaySummary.total} hábitos cumplidos; los días anteriores, próximamente`}
              />
            </Card>

            <NextReminderCard
              variant="web"
              titleId="h-next"
              title={next ? next.label : "Sin recordatorios"}
              onEdit={next ? () => onEdit(next.habit) : undefined}
              editLabel={next ? `Editar recordatorio de ${next.habit.name}` : "Editar recordatorio (no hay recordatorios)"}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default HabitsWeb;
