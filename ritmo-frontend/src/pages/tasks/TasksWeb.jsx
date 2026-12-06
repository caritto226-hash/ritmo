import { usePageState } from "../../ui/shell/ShellContext";
import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card, { CardHeader } from "../../ui/primitives/Card";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import Chip from "../../ui/primitives/Chip";
import HorizontalTimeline from "../../ui/charts/HorizontalTimeline";
import WeekBars from "../../ui/charts/WeekBars";
import TaskRow, { TaskTableHeader } from "../../ui/domain/TaskRow";
import AgendaList from "../../ui/domain/AgendaList";
import ViewToggle from "../../ui/primitives/ViewToggle";
import ChipRow from "../../ui/primitives/ChipRow";
import { selectTaskAgenda } from "../../hooks/data/agendaSelectors";
import { isTaskDone } from "../../hooks/data/todaySelectors";
import {
  filterTasks,
  formatTaskWhen,
  getTaskCategoryKey,
  NO_CATEGORY_KEY,
  selectByCategory,
  selectListTasks,
  selectTaskStats,
  selectTimedTasks,
  selectWeekCompleted,
  TASK_PRIORITIES,
} from "../../hooks/data/taskSelectors";
import { formatAgendaDay, formatClockWithPeriod, formatShortDay, parseDateKey, WEEKDAYS } from "../../utils/dates";
import { FEATURES } from "../../constants/features";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import styles from "./TasksWeb.module.css";

const STATUS_TABS = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "done", label: "Completadas" },
];

const LIST_TITLES = { day: "Todas las tareas", upcoming: "Próximas", archive: "Archivo de completadas" };

// "Hoy · viernes 4" / "Sábado 5 dic" (título de la lista del día, Tareas web.png).
function dayTitle(dateKey, todayKey) {
  const { day, weekday } = parseDateKey(dateKey);
  return dateKey === todayKey ? `Hoy · ${WEEKDAYS[weekday].toLowerCase()} ${day}` : formatAgendaDay(dateKey);
}

/**
 * Tareas web (Tareas web.png, ENTREGA_FASE3 4.3). Las cifras junto al título son siempre de hoy
 * (sin deltas "—"). view: preferencia tasksView ("hours" con la línea de tiempo, "stack" solo la
 * lista); listView: lo que elige el rail (día, próximas o completadas). La lista del día es
 * AgendaList en modo tabla con filtros de estado y ChipRow de categorías.
 */
function TasksWeb({
  tasks,
  categories,
  loading,
  error,
  onRetry,
  todayKey,
  selectedKey,
  weekStart,
  now,
  view,
  listView,
  onViewChange,
  onPickDate,
  onToggle,
  isPending,
  onOpen,
  onCreate,
  comingSoon,
}) {
  const [status, setStatus] = usePageState("web.status", "all");
  const [categoryKey, setCategoryKey] = usePageState("web.categoryKey", "all");

  const isToday = selectedKey === todayKey;
  // "Por hacer · hoy" solo cuenta las de hoy; las vencidas van en "Vencidas".
  const stats = selectTaskStats(tasks, todayKey, weekStart);
  // Sin deltas "—" (4.3): solo "hoy" donde aplica.
  const titleStats = [
    { value: stats.pending, delta: "hoy", label: "Por hacer" },
    { value: stats.doneToday, delta: "hoy", label: "Completadas" },
    { value: stats.overdue, label: "Vencidas" },
  ];

  const timeline = selectTimedTasks(tasks, selectedKey, isToday ? now.hours : null).map((entry) => ({
    key: `task-${entry.task.id}`,
    kind: "task",
    title: entry.task.title,
    start: entry.range.start,
    end: entry.range.end,
    lane: entry.lane,
    done: entry.done,
    hot: entry.hot,
    color: entry.task.category?.color,
    disabled: isPending(entry.task.id),
    onToggle: () => onToggle(entry.task),
    ariaLabel: `${entry.done ? "Marcar pendiente" : "Completar"}: ${entry.task.title}, ${formatClockWithPeriod(entry.range.start)}`,
  }));

  const baseList = selectListTasks(tasks, listView, selectedKey, todayKey);
  const rows = filterTasks(baseList, status, categoryKey);
  const week = selectWeekCompleted(tasks, todayKey, weekStart);
  const byCategory = selectByCategory(baseList);
  const isDayList = listView === "day";
  const agenda = isDayList ? selectTaskAgenda(filterTasks(tasks, status, categoryKey), selectedKey, todayKey) : [];
  const taskById = new Map(tasks.map((task) => [task.id, task]));

  const categoryChips = [
    { key: "all", label: "Todas las categorías", dot: "var(--text)" },
    ...categories.map((category) => ({ key: String(category.id), label: category.name, dot: category.color })),
  ];
  // Categorías desactivadas o tareas sin categoría que aparecen en la lista también se pueden filtrar.
  baseList.forEach((task) => {
    const key = getTaskCategoryKey(task);
    if (categoryChips.some((chip) => chip.key === key)) return;
    categoryChips.push(key === NO_CATEGORY_KEY
      ? { key, label: "Sin categoría", dot: "var(--lav-grey)" }
      : { key, label: task.category.name, dot: task.category.color });
  });

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Tareas" }]}
          title="Mis tareas"
          stats={titleStats}
          actions={
            <>
              {FEATURES.search && <IconButton icon="search" label="Buscar" onClick={() => comingSoon("Búsqueda")} />}
              <ViewToggle value={view} onChange={onViewChange} />
              <PillButton icon="calendar" trailingIcon="chevronDown" onClick={onPickDate} aria-label={`Día: ${formatShortDay(selectedKey)}. Cambiar día`}>
                {formatShortDay(selectedKey)}
              </PillButton>
            </>
          }
        />
      </ShellTitle>

      {error && !loading && (
        <ErrorState compact what="tareas" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tus tareas…" week={false} rows={4} />
      ) : (
        <div className={styles.layout}>
          <div className={styles.mainColumn}>
            {view === "hours" && (
            <Card aria-labelledby="h-hor" className={styles.card}>
              <CardHeader
                titleId="h-hor"
                className={styles.cardHeader}
                title={isToday ? "Tu horario de hoy" : `Tu horario · ${formatAgendaDay(selectedKey)}`}
                meta="Toca una tarea para completarla"
              />
              <HorizontalTimeline
                variant="tasks"
                items={timeline}
                now={isToday ? now.hours : null}
                emptyText="No hay tareas con hora este día."
              />
            </Card>
            )}

            <Card aria-labelledby="h-lista" className={styles.card}>
              <div className={styles.listHeader}>
                <h2 id="h-lista" className={styles.h2}>{isDayList ? dayTitle(selectedKey, todayKey) : LIST_TITLES[listView]}</h2>
                <div className={styles.tabs} role="group" aria-label="Estado">
                  {STATUS_TABS.map((tab) => (
                    <Chip key={tab.value} selected={status === tab.value} onClick={() => setStatus(tab.value)}>
                      {tab.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <ChipRow label="Categoría">
                {categoryChips.map((chip) => (
                  <Chip
                    key={chip.key}
                    variant="category"
                    className={styles.categoryChip}
                    dotColor={chip.dot}
                    selected={categoryKey === chip.key}
                    onClick={() => setCategoryKey(chip.key)}
                  >
                    {chip.label}
                  </Chip>
                ))}
              </ChipRow>
              {isDayList ? (
                <AgendaList
                  variant="table"
                  groups={agenda}
                  lateTitle="Vencidas"
                  onToggle={(row) => onToggle(taskById.get(row.id), selectedKey)}
                  onOpen={(row) => onOpen(taskById.get(row.id))}
                  isPending={(row) => isPending(row.id)}
                  empty={tasks.length === 0 ? (
                    <EmptyState
                      compact
                      title="Aún no tienes tareas"
                      message="Crea la primera y márcala cuando la termines."
                      actions={[{ label: "Crear tarea", onClick: onCreate }]}
                    />
                  ) : (
                    <EmptyState
                      compact
                      title={status === "all" && categoryKey === "all" ? "No hay tareas este día" : "No hay tareas con estos filtros este día"}
                      actions={[{ label: "Crear tarea", onClick: onCreate }]}
                    />
                  )}
                />
              ) : (
              <div className={styles.table}>
                <TaskTableHeader />
                {rows.map((task) => {
                  const done = isTaskDone(task);
                  return (
                    <TaskRow
                      key={task.id}
                      title={task.title}
                      done={done}
                      category={task.category}
                      priority={TASK_PRIORITIES[task.priority] || TASK_PRIORITIES.media}
                      when={formatTaskWhen(task, todayKey)}
                      disabled={isPending(task.id)}
                      onToggle={() => onToggle(task)}
                      onOpen={() => onOpen(task)}
                    />
                  );
                })}
                {rows.length === 0 && (
                  <EmptyState compact title={listView === "archive" ? "Aún no hay tareas completadas" : "No hay tareas próximas"} />
                )}
              </div>
              )}
            </Card>
          </div>

          <div className={styles.sideColumn}>
            <Card aria-labelledby="h-sem" className={`${styles.card} ${styles.weekCard}`}>
              <div className={styles.weekHead}>
                <h2 id="h-sem" className={styles.h2}>Esta semana</h2>
                <span className={styles.meta}>Completadas</span>
              </div>
              <span className={styles.weekTotal}>
                {week.total}
                <span className={styles.weekUnit}> {week.total === 1 ? "completada" : "completadas"} · según el día en que las hiciste</span>
              </span>
              <WeekBars
                days={week.days}
                ariaLabel={`Completadas esta semana: ${week.days.map((day) => `${day.label} ${day.count}`).join(", ")}`}
              />
            </Card>

            <Card aria-labelledby="h-cat" className={styles.card}>
              <h2 id="h-cat" className={styles.h2}>Por categoría</h2>
              {byCategory.map((group) => (
                <div key={group.key} className={styles.catRow}>
                  <span className={styles.catLabel}>{group.label}</span>
                  <span className={styles.catTrack}>
                    <span className={styles.catBar} style={{ width: `${group.pct}%`, "--cat-color": group.color }} />
                  </span>
                  <span className={styles.catCount}>{group.count}</span>
                </div>
              ))}
              {byCategory.length === 0 && <p className={styles.empty}>Sin tareas en esta vista.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export default TasksWeb;
