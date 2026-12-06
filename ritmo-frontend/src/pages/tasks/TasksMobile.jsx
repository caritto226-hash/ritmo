import { useState } from "react";
import { CirclePill, MobilePageTitle } from "../../ui/shell/MobileShell";
import WeekStrip from "../../ui/charts/WeekStrip";
import VerticalTimeline from "../../ui/charts/VerticalTimeline";
import TaskPill from "../../ui/domain/TaskPill";
import AgendaList from "../../ui/domain/AgendaList";
import ViewToggle from "../../ui/primitives/ViewToggle";
import EmptyState from "../../ui/primitives/EmptyState";
import { isTaskDoneOn, selectDayTasks } from "../../hooks/data/todaySelectors";
import { selectTaskAgenda } from "../../hooks/data/agendaSelectors";
import {
  selectTaskDates,
  selectTimedTasks,
  selectUntimedTasks,
  selectWeekDays,
} from "../../hooks/data/taskSelectors";
import { FEATURES } from "../../constants/features";
import { formatLongDate, formatShortDay } from "../../utils/dates";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import styles from "./TasksMobile.module.css";

/**
 * Tareas móvil (Tareas · por horas.png y Tareas · apilada.png). La barra superior y el Fab
 * ("Nueva tarea") los pone MainLayout. view: "hours" | "stack" (preferencia tasksView).
 * Por horas: vencidas de días anteriores (bloque lavanda), "Sin hora" y la línea de tiempo; sin
 * tareas con hora, EmptyState con "Ver las 24 h". Apilada: AgendaList.
 * onToggle(task, dateKey): en modo diario marca solo ese día (lo decide TasksPage).
 */
function TasksMobile({
  tasks,
  loading,
  error,
  onRetry,
  todayKey,
  selectedKey,
  weekStart,
  now,
  view,
  onViewChange,
  onSelectDay,
  onOpenCalendar,
  onToggle,
  isPending,
  onOpen,
}) {
  const [allHours, setAllHours] = useState(false);
  const isToday = selectedKey === todayKey;
  const dayTasks = selectDayTasks(tasks, selectedKey);
  const doneCount = dayTasks.filter((task) => isTaskDoneOn(task, selectedKey)).length;
  const pct = dayTasks.length === 0 ? 0 : Math.round((doneCount / dayTasks.length) * 100);
  const agenda = selectTaskAgenda(tasks, selectedKey, todayKey);
  const lateGroups = agenda.filter((group) => group.id === "late");
  const untimed = selectUntimedTasks(tasks, selectedKey);
  const taskById = new Map(tasks.map((task) => [task.id, task]));

  const timeline = selectTimedTasks(tasks, selectedKey).map((entry) => {
    const done = isTaskDoneOn(entry.task, selectedKey);
    return {
      key: entry.task.id,
      title: entry.task.title,
      meta: entry.task.category?.name || "Sin categoría",
      start: entry.range.start,
      end: entry.range.end,
      done,
      color: entry.task.category?.color,
      disabled: isPending(entry.task.id),
      onToggle: () => onToggle(entry.task, selectedKey),
      onOpen: () => onOpen(entry.task),
      toggleLabel: `${done ? "Marcar pendiente" : "Marcar completada"}: ${entry.task.title}`,
      openLabel: `Ver detalles de ${entry.task.title}`,
    };
  });

  const rowProps = {
    onToggle: (row) => onToggle(taskById.get(row.id), selectedKey),
    onOpen: (row) => onOpen(taskById.get(row.id)),
    isPending: (row) => isPending(row.id),
  };

  const dayWord = isToday ? "Hoy" : formatShortDay(selectedKey);

  return (
    <>
      <MobilePageTitle
        title="Mis tareas"
        subtitle={formatLongDate(selectedKey)}
        action={FEATURES.calendar ? <CirclePill icon="calendar" onClick={onOpenCalendar}>Calendario</CirclePill> : null}
      />

      <WeekStrip
        days={selectWeekDays(selectedKey, weekStart)}
        selectedKey={selectedKey}
        todayKey={todayKey}
        markedDates={selectTaskDates(tasks)}
        onSelect={onSelectDay}
      />

      <ViewToggle value={view} onChange={onViewChange} label="Vista de tareas" />

      {error && !loading && (
        <ErrorState compact what="tareas" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tus tareas…" week={false} rows={3} />
      ) : (
        <>
          <div className={styles.progress}>
            <div className={styles.progressText}>
              <span>{dayWord}: {doneCount} de {dayTasks.length} completadas</span>
              <span className={styles.pct}>{pct}%</span>
            </div>
            <div
              className={styles.track}
              role="progressbar"
              aria-label="Tareas completadas del día"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <div className={styles.fill} style={{ width: `${pct}%` }} />
            </div>
          </div>

          {view === "stack" ? (
            <AgendaList
              groups={agenda}
              lateTitle="Vencidas · de días anteriores"
              {...rowProps}
              empty={(
                <EmptyState
                  framed
                  title={isToday ? "No tienes tareas para hoy" : "No tienes tareas este día"}
                  message="Agrega una con el botón + o disfruta el día libre."
                />
              )}
            />
          ) : (
            <>
              <AgendaList groups={lateGroups} lateTitle="Vencidas · de días anteriores" {...rowProps} />

              {untimed.length > 0 && (
                <section className={styles.group} aria-labelledby="m-sinhora">
                  <h2 id="m-sinhora" className={styles.groupTitle}>Sin hora</h2>
                  <div className={styles.pills}>
                    {untimed.map((task) => (
                      <TaskPill
                        key={task.id}
                        variant="mobile"
                        title={task.title}
                        done={isTaskDoneOn(task, selectedKey)}
                        color={task.category?.color}
                        disabled={isPending(task.id)}
                        onToggle={() => onToggle(task, selectedKey)}
                        onOpen={() => onOpen(task)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {timeline.length > 0 || allHours ? (
                <VerticalTimeline
                  items={timeline}
                  now={isToday ? now.hours : null}
                  {...(allHours ? { startHour: 0, endHour: 24 } : {})}
                  emptyText="No hay tareas con hora este día."
                />
              ) : (
                <EmptyState
                  framed
                  icon="clock"
                  title={isToday ? "No hay tareas con hora hoy" : "No hay tareas con hora este día"}
                  message="Cuando agregues una, verás tu día por horas aquí."
                  actions={[{ label: "Ver las 24 h", icon: "clock", onClick: () => setAllHours(true) }]}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

export default TasksMobile;
