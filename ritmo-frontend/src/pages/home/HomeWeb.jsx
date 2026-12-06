import { usePageState, useShell } from "../../ui/shell/ShellContext";
import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import WidgetGrid, { AddWidgetButton, EditBanner } from "../../ui/widgets/WidgetGrid";
import { selectAgendaItems } from "../../hooks/data/todaySelectors";
import { addDays, formatAgendaDay, formatClockWithPeriod, MONTHS, parseDateKey } from "../../utils/dates";
import { WEB_WIDGETS } from "./homeWidgets";
import { FEATURES } from "../../constants/features";
import useQuote from "./useQuote";
import HomeWeekWidget from "./HomeWeekWidget";
import {
  AgendaWidget,
  CalendarWidget,
  EventsWidget,
  FinanceWidget,
  HabitsWidget,
  PagosWidget,
  RitmoWidget,
  TasksWidget,
  WeekExpensesWidget,
} from "./HomeWebWidgets";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import styles from "./HomeWeb.module.css";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
// "Diciembre" junto al título de Finanzas.
const formatMonthName = (dateKey) => {
  const name = MONTHS[parseDateKey(dateKey).month] || "";
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/**
 * Inicio web (Inicio.dc.html). Semana, la Agenda y el Calendario comparten el día elegido
 * (selectedKey, en HomePage), que también cambia lo que muestran Tareas y Eventos.
 */
function HomeWeb({
  model,
  data,
  now,
  firstName,
  loading,
  error,
  onRetry,
  editing,
  onToggleEditing,
  selectedKey,
  onSelectDay,
  onToggleTask,
  onToggleEvent,
  onMissEvent,
  onOverdue,
  onToggleHabit,
  onIncrementHabit,
  isPending,
  onSettle,
  comingSoon,
  layout,
}) {
  const { todayKey, summaries } = model;
  const { openNewActivity } = useShell();
  const [viewMonth, setViewMonth] = usePageState("web.viewMonth", () => parseDateKey(todayKey));
  const [filter, setFilter] = usePageState("web.filter", "all");
  const { quote, next: nextQuote } = useQuote();

  function selectDay(dateKey) {
    onSelectDay(dateKey);
    setViewMonth(parseDateKey(dateKey));
  }

  function shiftMonth(step) {
    setViewMonth(({ year, month }) => {
      const date = new Date(Date.UTC(year, month + step, 1));
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
    });
  }

  const isToday = selectedKey === todayKey;
  const agendaItems = selectAgendaItems(data, selectedKey)
    .filter((entry) => filter === "all" || entry.kind === filter)
    .map((entry) => ({
      key: entry.key,
      kind: entry.kind,
      title: entry.item.title,
      start: entry.range.start,
      end: entry.range.end,
      lane: entry.lane,
      done: entry.done,
      to: "/events",
      disabled: entry.kind === "task" && isPending("task", entry.item.id),
      onToggle: entry.kind === "task" ? () => onToggleTask(entry.item) : undefined,
      ariaLabel: `${entry.kind === "event" ? "Evento" : "Tarea"}: ${entry.item.title}, ${formatClockWithPeriod(entry.range.start)}${entry.done ? ", hecho" : ""}`,
    }));

  // Cifra junto al título: cuántos pendientes tiene lo que el widget muestra. En Tareas, si hoy
  // hay vencidas, "1 vencida" (Inicio web.png).
  const pendingMeta = (summary, one, many) => (summary.mode === "empty" ? "" : plural(summary.items.length, one, many));
  const tasksMeta = isToday && model.overdueCount > 0
    ? plural(model.overdueCount, "vencida", "vencidas")
    : pendingMeta(summaries.tasks, "pendiente", "pendientes");
  const metaFor = {
    tareas: tasksMeta,
    eventos: model.reviewEvents.length > 0
      ? plural(model.reviewEvents.length, "por revisar", "por revisar")
      : pendingMeta(summaries.events, "pendiente", "pendientes"),
    habitos: `${model.ritmo.habits.done}/${model.ritmo.habits.total} hoy`,
    fin: formatMonthName(todayKey),
  };

  const contentFor = {
    semana: () => (
      <HomeWeekWidget selectedKey={selectedKey} todayKey={todayKey} weekStart={model.weekStart} markedDates={model.markedDates} onSelect={selectDay} />
    ),
    eventos: () => (
      <EventsWidget
        summary={summaries.events}
        review={model.reviewEvents}
        todayKey={todayKey}
        onToggle={onToggleEvent}
        onMiss={onMissEvent}
        isPending={isPending}
      />
    ),
    ritmo: () => (
      <RitmoWidget
        ritmo={model.ritmo}
        summaryLine={model.summaryLine}
        quote={quote}
        onNextQuote={nextQuote}
        overdueCount={model.overdueCount}
        onOverdue={onOverdue}
      />
    ),
    agenda: () => (
      <AgendaWidget
        dayLabel={`${formatAgendaDay(selectedKey)}${isToday ? " · Hoy" : ""}`}
        items={agendaItems}
        filter={filter}
        onFilter={setFilter}
        onPrev={() => selectDay(addDays(selectedKey, -1))}
        onNext={() => selectDay(addDays(selectedKey, 1))}
        now={isToday ? now.hours : null}
        onAdd={openNewActivity}
      />
    ),
    pagos: () => <PagosWidget groups={model.reminders} due={summaries.payments.mode === "day" ? summaries.payments.top : []} today={todayKey} onSettle={onSettle} />,
    cal: () => (
      <CalendarWidget
        year={viewMonth.year}
        month={viewMonth.month}
        selectedKey={selectedKey}
        todayKey={todayKey}
        weekStart={model.weekStart}
        markedDates={model.markedDates}
        onSelect={selectDay}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
      />
    ),
    tareas: () => <TasksWidget summary={summaries.tasks} todayKey={todayKey} onToggle={onToggleTask} isPending={isPending} />,
    habitos: () => (
      <HabitsWidget
        pending={summaries.habits}
        ritmo={model.ritmo.habits}
        todayKey={todayKey}
        onToggle={onToggleHabit}
        onIncrement={onIncrementHabit}
        isPending={isPending}
        streak={model.streak}
      />
    ),
    fin: () => <FinanceWidget finance={model.finance} scheduled={model.scheduledThisMonth} message={model.financeMessage} />,
    gastos: () => <WeekExpensesWidget week={model.week} />,
  };

  const widgets = layout.layout.map(({ id, span }) => {
    const meta = WEB_WIDGETS[id];
    return {
      id,
      span,
      title: meta.title,
      tall: meta.tall,
      bare: meta.bare,
      canResize: meta.sizes.length > 1,
      meta: metaFor[id],
      href: meta.href,
      openLabel: meta.openLabel,
      tone: id === "ritmo" ? "ritmo" : "white",
      content: contentFor[id](),
    };
  });

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio" }, { label: "Resumen del día" }]}
          crumbStyle="folder"
          title={firstName ? `Hola, ${firstName}` : "Hola"}
          actions={
            <>
              {FEATURES.search && <IconButton icon="search" label="Buscar" onClick={() => comingSoon("Búsqueda")} />}
              {/* Una sola forma de cambiar de día (4.2): las píldoras de Semana; sin botón de fecha. */}
              <AddWidgetButton
                hidden={layout.hidden.map((id) => ({ id, title: WEB_WIDGETS[id].title }))}
                onAdd={layout.add}
              />
              <PillButton icon="layout" iconSize={17} pressed={editing} className={styles.customize} onClick={onToggleEditing}>
                {editing ? "Listo" : "Personalizar"}
              </PillButton>
            </>
          }
        />
      </ShellTitle>

      {editing && <EditBanner onReset={layout.reset} onDone={onToggleEditing} />}
      {error && !loading && (
        <ErrorState compact what="datos de hoy" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tu día…" week rows={3} />
      ) : (
        <WidgetGrid
          widgets={widgets}
          editing={editing}
          onMoveTo={layout.moveTo}
          onMove={layout.move}
          onResize={layout.resize}
          onRemove={layout.remove}
        />
      )}
    </>
  );
}

export default HomeWeb;
