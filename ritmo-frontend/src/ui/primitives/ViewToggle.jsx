import SegmentedControl from "./SegmentedControl";

const VIEW_TOGGLE_OPTIONS = [
  { value: "hours", label: "Por horas" },
  { value: "stack", label: "Apilada" },
];

/**
 * "Por horas / Apilada" de Tareas y Eventos (ENTREGA_FASE3 §2). value: "hours" | "stack", el valor
 * guardado en las preferencias tasksView / eventsView. Siempre SegmentedControl variant="mobile",
 * también en web (una sola apariencia en toda la app); el ancho lo da className o el contenedor.
 */
function ViewToggle({ value, onChange, label = "Vista", className }) {
  return (
    <SegmentedControl
      options={VIEW_TOGGLE_OPTIONS}
      value={value}
      onChange={onChange}
      label={label}
      variant="mobile"
      className={className}
    />
  );
}

export default ViewToggle;
