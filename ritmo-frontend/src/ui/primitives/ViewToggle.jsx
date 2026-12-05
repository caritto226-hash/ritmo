import SegmentedControl from "./SegmentedControl";

const VIEW_TOGGLE_OPTIONS = [
  { value: "hours", label: "Por horas" },
  { value: "stack", label: "Apilada" },
];

/**
 * "Por horas / Apilada" de Tareas y Eventos (ENTREGA_FASE3 §2). value: "hours" | "stack", el valor
 * guardado en las preferencias tasksView / eventsView. variant: mobile (ancho completo) | web.
 */
function ViewToggle({ value, onChange, label = "Vista", variant = "mobile", className }) {
  return (
    <SegmentedControl
      options={VIEW_TOGGLE_OPTIONS}
      value={value}
      onChange={onChange}
      label={label}
      variant={variant}
      className={className}
    />
  );
}

export default ViewToggle;
