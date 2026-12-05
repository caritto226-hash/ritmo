import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CirclePill, MobilePageTitle } from "../../ui/shell/MobileShell";
import MobileWidgetGrid, { AddWidgetSheet, MobileEditBanner } from "../../ui/widgets/MobileWidgetGrid";
import HabitRow from "../../ui/domain/HabitRow";
import { getHabitTint, isHabitDone, selectHabitProgress } from "../../hooks/data/habitSelectors";
import { isTaskDone, selectDayTasks } from "../../hooks/data/todaySelectors";
import { formatLongDate } from "../../utils/dates";
import { MOBILE_WIDGETS } from "./homeWidgets";
import HomeWeekWidget from "./HomeWeekWidget";
import SummarySheet from "./SummarySheet";
import { EventRows, HabitTomorrowRows, PaymentRows, TaskRows } from "./HomeSummary";
import {
  DayWidget,
  EventsWidget,
  FinanceWidget,
  HabitsWidget,
  PaymentsWidget,
  SummaryWidget,
  TasksWidget,
} from "./HomeMobileWidgets";
import styles from "./HomeMobile.module.css";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const HABIT_ICON_FALLBACK = "heart-pulse";

// Hoja de pendientes que abre cada mosaico al tocarlo.
const SHEETS = {
  tareas: { title: "Tareas", moreTo: "/tasks", module: "Tareas", label: "Ver tareas pendientes" },
  eventos: { title: "Eventos", moreTo: "/events", module: "Eventos", label: "Ver eventos pendientes" },
  habitos: { title: "Hábitos", moreTo: "/habits", module: "Hábitos", label: "Registrar hábitos de hoy" },
  fin: { title: "Pagos por confirmar", moreTo: "/expenses", module: "Finanzas", label: "Ver pagos por confirmar" },
};

/**
 * Hoy móvil (Hoy.dc.html). La barra superior (menú, +, campana) la pone MainLayout.
 * Semana elige el día de Tareas y Eventos. Tareas, Eventos, Hábitos y Finanzas muestran su resumen
 * de pendientes y, al tocarlos, una hoja con los 3 más urgentes para marcarlos ahí mismo.
 */
function HomeMobile({
  model,
  data,
  now,
  firstName,
  loading,
  error,
  editing,
  onToggleEditing,
  selectedKey,
  onSelectDay,
  onToggleTask,
  onToggleEvent,
  onSettle,
  onToggleHabit,
  onIncrementHabit,
  onAdjustHabit,
  sheetOnTop,
  isPending,
  layout,
}) {
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const { ritmo, reminders, visibleReminders, summaries, todayKey } = model;

  // Tareas y eventos de hoy (sin vencidas, igual que el %); las vencidas se mencionan aparte.
  // Los pagos siguen la preferencia paymentsVisibleFrom (model.visibleReminders).
  const tasksLeft = ritmo.tasks.total - ritmo.tasks.done;
  const eventsLeft = ritmo.events.total - ritmo.events.done;
  const overdueNote = model.overdueCount > 0 ? ` · tienes ${plural(model.overdueCount, "vencida", "vencidas")}` : "";
  const tail = visibleReminders.lateCount > 0
    ? `Tienes ${plural(visibleReminders.lateCount, "pago vencido", "pagos vencidos")}.`
    : "Vas muy bien, sigue así.";
  const summaryLine = `Te faltan ${plural(tasksLeft, "tarea de hoy", "tareas de hoy")}${overdueNote}, ${plural(eventsLeft, "evento", "eventos")} y ${plural(visibleReminders.out.length, "pago", "pagos")}. ${tail}`;
  const tasksDone = summaries.tasks.mode === "tomorrow" ? 0 : selectDayTasks(data.tasks, summaries.tasks.dateKey).filter(isTaskDone).length;

  const contentFor = {
    semana: () => (
      <HomeWeekWidget size="md" selectedKey={selectedKey} todayKey={todayKey} weekStart={model.weekStart} markedDates={model.markedDates} onSelect={onSelectDay} />
    ),
    resumen: () => <SummaryWidget ritmo={ritmo} summaryLine={summaryLine} />,
    eventos: () => <EventsWidget summary={summaries.events} todayKey={todayKey} />,
    habitos: () => <HabitsWidget summary={ritmo.habits} pending={summaries.habits} todayKey={todayKey} />,
    tareas: () => <TasksWidget summary={summaries.tasks} doneCount={tasksDone} todayKey={todayKey} />,
    fin: () => <FinanceWidget summary={summaries.payments} finance={model.finance} message={model.financeMessage} todayKey={todayKey} />,
    pagos: () => <PaymentsWidget groups={reminders} today={todayKey} onSettle={onSettle} />,
    dia: () => <DayWidget tasks={model.tasks} events={model.events} nowHours={now.hours} />,
  };

  const widgets = layout.layout.map(({ id }) => {
    const meta = MOBILE_WIDGETS[id];
    return {
      id,
      title: meta.title,
      size: meta.size,
      href: meta.href,
      openLabel: meta.openLabel,
      tone: id === "resumen" ? "ritmo" : "white",
      content: contentFor[id](),
      onActivate: SHEETS[id] ? () => setSheet(id) : undefined,
      activateLabel: SHEETS[id]?.label,
    };
  });

  function renderHabit(habit) {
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
        disabled={isPending("habit", habit.id)}
        onToggle={() => onToggleHabit(habit)}
        onIncrement={() => onIncrementHabit(habit)}
        onAdjust={() => onAdjustHabit(habit)}
        onOpen={() => navigate("/habits")}
      />
    );
  }

  // La hoja muestra todos los pendientes del día (el mosaico solo los 3 primeros).
  const rowsFor = {
    tareas: () => <TaskRows tasks={summaries.tasks.items} todayKey={todayKey} onToggle={onToggleTask} isPending={isPending} />,
    eventos: () => <EventRows events={summaries.events.items} onToggle={onToggleEvent} isPending={isPending} />,
    habitos: () => (summaries.habits.mode === "tomorrow"
      ? <HabitTomorrowRows habits={summaries.habits.items} />
      : summaries.habits.items.map(renderHabit)),
    fin: () => <PaymentRows reminders={summaries.payments.items} todayKey={todayKey} onSettle={onSettle} />,
  };
  const summaryFor = { tareas: summaries.tasks, eventos: summaries.events, habitos: summaries.habits, fin: summaries.payments };

  return (
    <>
      <MobilePageTitle
        title={firstName ? `Hola, ${firstName}` : "Hola"}
        subtitle={formatLongDate(todayKey)}
        action={
          <CirclePill icon="layout" pressed={editing} onClick={onToggleEditing}>
            {editing ? "Listo" : "Personalizar"}
          </CirclePill>
        }
      />

      {editing && <MobileEditBanner onAdd={() => setAddOpen(true)} onReset={layout.reset} />}
      {error && <p role="alert" className={styles.alert}>{error}</p>}

      {loading ? (
        <p role="status" className={styles.loading}>Cargando tu día…</p>
      ) : (
        <MobileWidgetGrid
          widgets={widgets}
          editing={editing}
          onMove={layout.move}
          onMoveTo={layout.moveTo}
          onRemove={layout.remove}
          onAddRequest={() => setAddOpen(true)}
        />
      )}

      <AddWidgetSheet
        open={addOpen}
        hidden={layout.hidden.map((id) => ({ id, title: MOBILE_WIDGETS[id].title, description: MOBILE_WIDGETS[id].description }))}
        onAdd={layout.add}
        onClose={() => setAddOpen(false)}
      />

      {sheet && (
        <SummarySheet
          open
          paused={sheetOnTop}
          title={SHEETS[sheet].title}
          summary={summaryFor[sheet]}
          todayKey={todayKey}
          openTo={SHEETS[sheet].moreTo}
          module={SHEETS[sheet].module}
          onClose={() => setSheet(null)}
        >
          {rowsFor[sheet]()}
        </SummarySheet>
      )}
    </>
  );
}

export default HomeMobile;
