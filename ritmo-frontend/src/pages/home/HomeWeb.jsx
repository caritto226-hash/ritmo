import { usePageState } from "../../ui/shell/ShellContext";
import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import WidgetGrid, { AddWidgetButton, EditBanner } from "../../ui/widgets/WidgetGrid";
import { selectAgendaItems } from "../../hooks/data/todaySelectors";
import { addDays, formatAgendaDay, formatClockWithPeriod, formatDayPill, parseDateKey } from "../../utils/dates";
import { WEB_WIDGETS } from "./homeWidgets";
import { FEATURES } from "../../constants/features";
import { isHabitDone } from "../../hooks/data/todaySelectors";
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
import styles from "./HomeWeb.module.css";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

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
  editing,
  onToggleEditing,
  selectedKey,
  onSelectDay,
  onToggleTask,
  onToggleEvent,
  onToggleHabit,
  onIncrementHabit,
  onAdjustHabit,
  onOpenStreak,
  isPending,
  onSettle,
  comingSoon,
  layout,
}) {
  const { todayKey, summaries } = model;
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

  const pendingOut = model.reminders.out.length;
  // Cifra junto al título: cuántos pendientes tiene lo que el widget muestra.
  const pendingMeta = (summary, one, many) => (summary.mode === "empty" ? "" : plural(summary.items.length, one, many));
  const metaFor = {
    pagos: `${pendingOut} por pagar`,
    tareas: pendingMeta(summaries.tasks, "pendiente", "pendientes"),
    eventos: pendingMeta(summaries.events, "pendiente", "pendientes"),
    habitos: `${model.ritmo.habits.done}/${model.ritmo.habits.total} hoy`,
    fin: pendingMeta(summaries.payments, "por confirmar", "por confirmar"),
  };

  const contentFor = {
    semana: () => (
      <HomeWeekWidget selectedKey={selectedKey} todayKey={todayKey} weekStart={model.weekStart} markedDates={model.markedDates} onSelect={selectDay} />
    ),
    eventos: () => <EventsWidget summary={summaries.events} todayKey={todayKey} onToggle={onToggleEvent} isPending={isPending} />,
    ritmo: () => (
      <RitmoWidget
        ritmo={model.ritmo}
        summaryLine={model.summaryLine}
        quote={quote}
        onNextQuote={nextQuote}
        onEditQuotes={FEATURES.editQuotes ? () => comingSoon("Editar tus frases") : undefined}
        streakDays={model.streak?.current}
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
      />
    ),
    pagos: () => <PagosWidget groups={model.reminders} today={todayKey} onSettle={onSettle} />,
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
        isPending={isPending}
        streak={model.streak}
        counterHabit={model.counterHabit}
        onOpenStreak={onOpenStreak}
        onCounter={(habit) => (isHabitDone(habit) ? onAdjustHabit(habit) : onIncrementHabit(habit))}
      />
    ),
    fin: () => (
      <FinanceWidget summary={summaries.payments} finance={model.finance} message={model.financeMessage} todayKey={todayKey} onSettle={onSettle} />
    ),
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
              <PillButton icon="calendar" onClick={() => selectDay(todayKey)} aria-label={`Hoy, ${formatDayPill(todayKey)}. Volver la agenda a hoy`}>
                {formatDayPill(todayKey)}
              </PillButton>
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
      {error && <p role="alert" className={styles.alert}>{error}</p>}

      {loading ? (
        <p role="status" className={styles.loading}>Cargando tu día…</p>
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
