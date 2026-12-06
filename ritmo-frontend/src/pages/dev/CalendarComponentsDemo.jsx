import { useState } from "react";
import Card from "../../ui/primitives/Card";
import MonthMini, { CalendarLegend } from "../../ui/charts/MonthMini";
import MonthBoard from "../../ui/charts/MonthBoard";
import AgendaList from "../../ui/domain/AgendaList";
import {
  prepareCalendarData,
  selectCalendarDay,
  selectMonthLabels,
  selectMonthMarks,
} from "../../hooks/data/calendarSelectors";
import { getBogotaNow, makeDateKey, parseDateKey } from "../../utils/dates";
import categoryColors from "../../constants/categoryColors";
import styles from "./UiPlayground.module.css";

// Componentes de /calendar (PropCalendarioMes y WPropCalendario) con datos de ejemplo del mes
// actual. Solo existen en /dev/ui; la pantalla real arma el mes con lo que carga la API.

const LONG_TITLE = "Revisar con calma el informe trimestral del proyecto y dejar notas para el equipo";

function sampleData(year, month) {
  const day = (number) => makeDateKey(year, month, number);
  const vivienda = { name: "Vivienda y servicios", color: categoryColors[5] };
  const salud = { name: "Salud", color: categoryColors[2] };
  return prepareCalendarData({
    tasks: [
      { id: 1, title: "Prueba TiDB", dueDate: day(2), status: "pendiente" },
      { id: 2, title: LONG_TITLE, dueDate: day(9), status: "pendiente" },
      ...Array.from({ length: 4 }, (_, index) => ({ id: 10 + index, title: `Tarea ${index + 1}`, dueDate: day(9), status: index === 0 ? "completada" : "pendiente" })),
    ],
    events: [
      { id: 20, title: "Reunión · revisión de avance", eventDate: day(3), eventTime: "10:00:00", duration: 60, status: "programado" },
      { id: 21, title: "Viaje a Pacho", eventDate: day(24), endDate: day(27), status: "programado", category: { name: "Familia", color: categoryColors[2] } },
      { id: 22, title: "Almuerzo familiar", eventDate: day(6), eventTime: "13:00:00", duration: 90, status: "programado" },
    ],
    reminders: [
      { occurrenceId: 1, recurrenceId: 1, concept: "Arriendo", amount: "-1200000", scheduledDate: day(2), isOverdue: false, category: vivienda },
    ],
    recurrences: [{ recurrenceId: 2, concept: "Mercado", amount: "-300000", nextScheduledDate: day(12), isActive: true }],
    habits: [{ id: 5, name: "Agua", category: salud }],
    habitLog: [{ habitId: 5, date: day(2), amount: 8, target: 8, completed: true }],
  });
}

function CalendarComponentsDemo() {
  const now = getBogotaNow();
  const { year, month } = parseDateKey(now.dateKey);
  const [selectedKey, setSelectedKey] = useState(makeDateKey(year, month, 2));
  const data = sampleData(year, month);
  const marks = selectMonthMarks(data, year, month);
  const labels = selectMonthLabels(data, year, month);
  const day = selectCalendarDay(data, selectedKey, now.dateKey);

  return (
    <section className={styles.section} aria-labelledby="sec-calendar">
      <h2 id="sec-calendar" className={styles.h2}>Calendario · MonthMini (calendar), CalendarLegend y MonthBoard</h2>
      <div className={styles.grid}>
        <Card padding="md" aria-labelledby="demo-cal-month" style={{ maxWidth: 390 }}>
          <MonthMini
            variant="calendar"
            titleId="demo-cal-month"
            year={year}
            month={month}
            selectedKey={selectedKey}
            todayKey={now.dateKey}
            marks={marks}
            onSelect={setSelectedKey}
            onPrev={() => {}}
            onNext={() => {}}
          />
          <CalendarLegend />
          <AgendaList groups={day.groups} onToggle={() => {}} onOpen={() => {}} />
        </Card>
      </div>
      <Card aria-labelledby="demo-cal-board">
        <MonthBoard
          titleId="demo-cal-board"
          year={year}
          month={month}
          labels={labels}
          selectedKey={selectedKey}
          todayKey={now.dateKey}
          onSelect={setSelectedKey}
          onPrev={() => {}}
          onNext={() => {}}
        />
      </Card>
    </section>
  );
}

export default CalendarComponentsDemo;
