import { MobilePageTitle } from "../../ui/shell/MobileShell";
import Card from "../../ui/primitives/Card";
import Chip from "../../ui/primitives/Chip";
import ChipRow from "../../ui/primitives/ChipRow";
import EmptyState from "../../ui/primitives/EmptyState";
import ErrorState from "../../ui/primitives/ErrorState";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import SegmentedControl from "../../ui/primitives/SegmentedControl";
import Skeleton from "../../ui/primitives/Skeleton";
import MonthMini, { CalendarLegend } from "../../ui/charts/MonthMini";
import AgendaList from "../../ui/domain/AgendaList";
import { CALENDAR_FILTERS, CALENDAR_VIEWS } from "../../hooks/data/calendarSelectors";
import { formatLongDate, formatMonthTitle } from "../../utils/dates";
import styles from "./CalendarMobile.module.css";

/**
 * Calendario móvil (PropCalendarioMes, ENTREGA_FASE3 3.9). Encabezado con el mes y "Hoy",
 * segmento Día / Mes y filtros. Mes: tarjeta con el mes, leyenda y la lista del día elegido.
 * Día: la lista a pantalla completa con flechas de día. El Fab ("Nueva actividad") lo pone
 * MainLayout y abre sus formularios en el día elegido.
 */
function CalendarMobile({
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
  const isToday = selectedKey === todayKey;
  const dayTitle = formatLongDate(selectedKey);
  const list = (
    <AgendaList
      groups={day.groups}
      onToggle={onToggle}
      onOpen={onOpen}
      isPending={isPending}
      empty={(
        <EmptyState
          framed
          icon="calendarDays"
          title="Nada para este día"
          message={isToday ? "Hoy está libre. Agrega algo si lo necesitas." : "Este día está libre. Agrega algo si lo necesitas."}
          actions={[{ label: "Agregar algo", onClick: onAdd }]}
        />
      )}
    />
  );

  return (
    <>
      <MobilePageTitle
        title="Calendario"
        subtitle={formatMonthTitle(year, month)}
        action={(
          <PillButton variant="soft" size="md" onClick={onToday} aria-label="Ir a hoy" className={styles.today}>
            Hoy
          </PillButton>
        )}
      />

      <SegmentedControl variant="mobile" label="Vista del calendario" value={view} onChange={onViewChange} options={CALENDAR_VIEWS} />

      <ChipRow label="Mostrar">
        {CALENDAR_FILTERS.map((option) => (
          <Chip key={option.value} variant="mobile" selected={filter === option.value} onClick={() => onFilterChange(option.value)}>
            {option.label}
          </Chip>
        ))}
      </ChipRow>

      {error && !loading && (
        <ErrorState compact what="el calendario" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tu calendario…" week={false} rows={4} />
      ) : view === "day" ? (
        <section className={styles.section} aria-labelledby="m-cal-day">
          <div className={styles.dayNav}>
            <IconButton icon="chevronLeft" label="Día anterior" size={44} iconSize={14} variant="soft" strokeWidth={2} onClick={onPrevDay} />
            <h2 id="m-cal-day" className={styles.dayNavTitle} aria-live="polite">{dayTitle}</h2>
            <IconButton icon="chevronRight" label="Día siguiente" size={44} iconSize={14} variant="soft" strokeWidth={2} onClick={onNextDay} />
          </div>
          {list}
        </section>
      ) : (
        <>
          <Card padding="md" className={styles.month} aria-labelledby="m-cal-month">
            <MonthMini
              variant="calendar"
              titleId="m-cal-month"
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
          </Card>
          <CalendarLegend kinds={legendKinds} />
          <section className={styles.section} aria-labelledby="m-cal-selected">
            <h2 id="m-cal-selected" className={styles.dayTitle}>{dayTitle}</h2>
            {list}
          </section>
        </>
      )}
    </>
  );
}

export default CalendarMobile;
