import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePageState, useShell, useShellRail } from "../../ui/shell/ShellContext";
import useEvents from "../../hooks/data/useEvents";
import useNow from "../../hooks/useNow";
import useCreateIntent from "../../hooks/useCreateIntent";
import usePreferences from "../../hooks/usePreferences";
import { markPastUnmarked, selectEventDates } from "../../hooks/data/eventSelectors";
import { FEATURES, whenEnabled } from "../../constants/features";
import DatePickerSheet from "../../ui/domain/DatePickerSheet";
import EventFormModal from "./EventFormModal";
import EventDetailSheet from "./EventDetailSheet";
import EventsWeb from "./EventsWeb";
import EventsMobile from "./EventsMobile";

/**
 * Eventos: web (EventosWeb.dc.html, ≥ 760 px) y móvil (Eventos.dc.html, < 760 px) con los mismos
 * datos (GET /events) y manejadores. "Reuniones" y "Lugares" del rail no tienen respaldo en la
 * API: ocultos con su bandera (constants/features.js).
 * Cada evento lleva isPastUnmarked (pasó y sigue programado) para mostrarlo "Pasó · sin marcar".
 */
function EventsPage() {
  const { isWeb, notify, comingSoon } = useShell();
  const { preferences, setPreference } = usePreferences();
  const { weekStart, eventsView } = preferences;
  const now = useNow();
  const location = useLocation();
  const navigate = useNavigate();
  const data = useEvents({ notify });
  const todayKey = now.dateKey;
  const events = useMemo(() => markPastUnmarked(data.events, todayKey, now.hours), [data.events, todayKey, now.hours]);
  const [selectedKey, setSelectedKey] = usePageState("selectedKey", todayKey);
  const [form, setForm] = useState(null);
  // Desde /calendar con { openId }: la página se monta con el detalle de ese evento abierto.
  const [detailId, setDetailId] = useState(() => location.state?.openId ?? null);
  const [pickingDate, setPickingDate] = useState(false);

  useCreateIntent(() => setForm({ event: null }));

  // Desde /calendar: { date } abre ese día (el detalle con openId ya se abrió al montar).
  const fromCalendar = location.state?.date ? location.state : null;
  useEffect(() => {
    if (!fromCalendar) return;
    setSelectedKey(fromCalendar.date);
    navigate(location.pathname, { replace: true, state: null });
  }, [fromCalendar, setSelectedKey, navigate, location.pathname]);

  useShellRail([
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Eventos", icon: "calendar", to: "/events" },
    ...whenEnabled(FEATURES.calendar, { label: "Calendario", icon: "calendarDays", to: "/calendar" }),
    ...whenEnabled(FEATURES.meetings, { label: "Reuniones", icon: "users", onClick: () => comingSoon("Reuniones") }),
    ...whenEnabled(FEATURES.places, { label: "Lugares", icon: "pin", onClick: () => comingSoon("Lugares") }),
  ]);

  // El detalle se lee de la lista actual: si el evento cambia o desaparece, la hoja lo refleja.
  const detailEvent = events.find((event) => event.id === detailId) || null;

  const shared = {
    events,
    weekStart,
    loading: data.loading,
    error: data.error,
    onRetry: data.reload,
    todayKey,
    selectedKey,
    now,
    onSelectDay: setSelectedKey,
    onPickDate: () => setPickingDate(true),
    onOpenCalendar: () => navigate("/calendar", { state: { date: selectedKey } }),
    view: eventsView,
    onViewChange: (value) => setPreference("eventsView", value),
    onToggle: data.toggleEvent,
    onMissed: data.missEvent,
    onCancel: data.cancelEvent,
    onRestore: data.restoreEvent,
    isPending: data.isPending,
    onOpen: (event) => setDetailId(event.id),
    onCreate: () => setForm({ event: null }),
  };

  return (
    <>
      {isWeb ? <EventsWeb {...shared} /> : <EventsMobile {...shared} />}

      {detailEvent && !form && (
        <EventDetailSheet
          key={detailEvent.id}
          event={detailEvent}
          onClose={() => setDetailId(null)}
          onEdit={(event) => {
            setDetailId(null);
            setForm({ event });
          }}
          onDuplicate={data.duplicateEvent}
          onDelete={data.deleteEvent}
          onCancel={data.cancelEvent}
          onRestore={data.restoreEvent}
        />
      )}

      {form && (
        <EventFormModal
          event={form.event}
          defaultDate={selectedKey}
          categories={data.categories}
          onClose={() => setForm(null)}
          onSubmit={data.saveEvent}
          onCategoriesChanged={data.reloadCategories}
        />
      )}

      {pickingDate && (
        <DatePickerSheet
          value={selectedKey}
          todayKey={todayKey}
          weekStart={weekStart}
          markedDates={selectEventDates(events)}
          onSelect={setSelectedKey}
          onClose={() => setPickingDate(false)}
        />
      )}
    </>
  );
}

export default EventsPage;
