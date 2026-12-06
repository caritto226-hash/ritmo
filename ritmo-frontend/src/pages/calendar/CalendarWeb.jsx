import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card from "../../ui/primitives/Card";
import Chip from "../../ui/primitives/Chip";
import ChipRow from "../../ui/primitives/ChipRow";
import EmptyState from "../../ui/primitives/EmptyState";
import ErrorState from "../../ui/primitives/ErrorState";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import SegmentedControl from "../../ui/primitives/SegmentedControl";
import Skeleton from "../../ui/primitives/Skeleton";
import MonthBoard from "../../ui/charts/MonthBoard";
import MonthMini, { CalendarLegend } from "../../ui/charts/MonthMini";
import AgendaList from "../../ui/domain/AgendaList";
import { CALENDAR_FILTERS, CALENDAR_VIEWS } from "../../hooks/data/calendarSelectors";
import { formatLongDate, parseDateKey, WEEKDAYS } from "../../utils/dates";
import styles from "./CalendarWeb.module.css";

const FILTER_DOTS = { task: "var(--cal-task)", event: "var(--cal-event)", payment: "var(--cal-payment)", habit: "var(--cal-habit)" };

function shortWeekdayDay(dateKey) {
  const { day, weekday } = parseDateKey(dateKey);
  return { title: `${WEEKDAYS[weekday]} ${day}`, lower: `${WEEKDAYS[weekday].toLowerCase()} ${day}` };
}

function countLabel(count) {
  if (count === 0) return "Nada este día";
  return count === 1 ? "1 cosa este día" : `${count} cosas este día`;
}

/**
 * Calendario web (WPropCalendario, ENTREGA_FASE3 4.7). Título con el segmento Día / Mes y "Hoy";
 * el botón "Nueva actividad" de la cabecera lo pone MainLayout. Mes: rejilla grande (MonthBoard)
 * con los filtros y, a la derecha, la lista del día elegido con "Agregar al [día]". Día: la lista
 * en tabla con flechas de día y, a la derecha, el mes pequeño para saltar de día.
 */
function CalendarWeb({
  loading,
  error,
  onRetry,
  todayKey,
  selectedKey,
  year,
  month,
  weekStart,
  view,
  onViewChange,
  filter,
  onFilterChange,
  legendKinds,
  marks,
  labels,
  day,
  onSelectDay,
  onPrevMonth,
  onNextMonth,
  onPrevDay,
  onNextDay,
  onToday,
  onToggle,
  onOpen,
  isPending,
  onAdd,
}) {
  const names = shortWeekdayDay(selectedKey);
  const isDay = view === "day";

  const filters = (
    <ChipRow label="Mostrar" className={styles.filters}>
      {CALENDAR_FILTERS.map((option) => (
        <Chip
          key={option.value}
          variant="category"
          className={styles.filterChip}
          selected={filter === option.value}
          dotColor={FILTER_DOTS[option.value]}
          onClick={() => onFilterChange(option.value)}
        >
          {option.label}
        </Chip>
      ))}
    </ChipRow>
  );

  const empty = (
    <EmptyState
      compact
      icon="calendarDays"
      title="Nada para este día"
      message="Este día está libre."
      actions={[{ label: "Agregar algo", onClick: onAdd }]}
    />
  );

  const addButton = (
    <PillButton variant="soft" size="lg" icon="plus" block onClick={onAdd}>
      Agregar al {names.lower}
    </PillButton>
  );

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Calendario" }]}
          title="Calendario"
          actions={(
            <>
              <SegmentedControl label="Vista del calendario" value={view} onChange={onViewChange} options={CALENDAR_VIEWS} />
              <PillButton variant="soft" onClick={onToday} aria-label="Ir a hoy">Hoy</PillButton>
            </>
          )}
        />
      </ShellTitle>

      {error && !loading && (
        <ErrorState compact what="el calendario" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tu calendario…" week={false} rows={4} />
      ) : (
        <div className={styles.layout}>
          {isDay ? (
            <Card className={styles.main} aria-labelledby="w-cal-day">
              <div className={styles.dayHeader}>
                <div className={styles.dayNav}>
                  <IconButton icon="chevronLeft" label="Día anterior" size={40} iconSize={14} variant="soft" strokeWidth={2} onClick={onPrevDay} />
                  <h2 id="w-cal-day" className={styles.dayNavTitle} aria-live="polite">{formatLongDate(selectedKey)}</h2>
                  <IconButton icon="chevronRight" label="Día siguiente" size={40} iconSize={14} variant="soft" strokeWidth={2} onClick={onNextDay} />
                </div>
                {filters}
              </div>
              <AgendaList groups={day.groups} variant="table" onToggle={onToggle} onOpen={onOpen} isPending={isPending} empty={empty} />
            </Card>
          ) : (
            <Card className={styles.main} aria-labelledby="w-cal-month">
              <MonthBoard
                titleId="w-cal-month"
                year={year}
                month={month}
                labels={labels}
                selectedKey={selectedKey}
                todayKey={todayKey}
                weekStart={weekStart}
                onSelect={onSelectDay}
                onPrev={onPrevMonth}
                onNext={onNextMonth}
                toolbar={filters}
              />
            </Card>
          )}

          <Card className={styles.side} aria-labelledby="w-cal-side">
            {isDay ? (
              <>
                <MonthMini
                  variant="calendar"
                  titleId="w-cal-side"
                  year={year}
                  month={month}
                  selectedKey={selectedKey}
                  todayKey={todayKey}
                  marks={marks}
                  weekStart={weekStart}
                  onSelect={onSelectDay}
                  onPrev={onPrevMonth}
                  onNext={onNextMonth}
                />
                <CalendarLegend kinds={legendKinds} />
              </>
            ) : (
              <>
                <div className={styles.sideHeader}>
                  <h2 id="w-cal-side" className={styles.sideTitle}>{names.title}</h2>
                  <span className={styles.sideMeta}>{countLabel(day.count)}</span>
                </div>
                <AgendaList groups={day.groups} onToggle={onToggle} onOpen={onOpen} isPending={isPending} empty={null} />
              </>
            )}
            {addButton}
          </Card>
        </div>
      )}
    </>
  );
}

export default CalendarWeb;
