import DetailSheet from "../../ui/domain/DetailSheet";
import { getTaskTimeRange } from "../../hooks/data/todaySelectors";
import { formatTaskTimeSpan, isDailyTask, TASK_PRIORITIES, TASK_STATUS_LABELS } from "../../hooks/data/taskSelectors";
import { getTaskRange, listRangeKeys } from "../../hooks/data/rangeSelectors";
import { isTaskDone } from "../../hooks/data/todaySelectors";
import { formatClockWithPeriod, formatLongDate, toDateKey } from "../../utils/dates";
import { RECURRENCE_LABELS } from "../../constants/recurrence";

// Detalle de una tarea con Editar, Duplicar y Eliminar (DetailSheet). Modo diario (#34): los días
// hechos y "Completar toda la tarea" (onCompleteAll), que la marca completada de una vez.
function TaskDetailSheet({ task, onClose, onEdit, onDuplicate, onDelete, onCompleteAll }) {
  const daily = isDailyTask(task);
  const totalDays = daily ? listRangeKeys(getTaskRange(task)).length : 0;
  const dateKey = toDateKey(task.dueDate);
  const range = getTaskTimeRange(task);
  const details = [
    { label: "Descripción", value: task.description || "Sin descripción" },
    { label: "Fecha", value: dateKey ? formatLongDate(dateKey) : "Sin fecha" },
    // Varios días con hora: el bloque entero ("Jue 3 dic 9:00 a. m. – Lun 7 dic 6:00 p. m.").
    { label: "Hora", value: formatTaskTimeSpan(task) ?? (range ? `${formatClockWithPeriod(range.start)} – ${formatClockWithPeriod(range.end)}` : "Sin hora") },
    { label: "Prioridad", value: TASK_PRIORITIES[task.priority]?.label || task.priority },
    { label: "Estado", value: TASK_STATUS_LABELS[task.status] || task.status },
    { label: "Se completa", value: daily ? `Cada día · ${(task.completedDays || []).length} de ${totalDays} días hechos` : "" },
    { label: "Duración", value: task.duration ? `${task.duration} min` : "" },
    { label: "Categoría", value: task.category?.name || "Sin categoría" },
    { label: "Propósito", value: task.category?.description || "" },
    { label: "Repetir", value: RECURRENCE_LABELS[task.recurrenceFrequency] || "" },
  ];

  return (
    <DetailSheet
      title={task.title}
      details={details}
      deleteQuestion="¿Eliminar esta tarea? Esta acción no se puede deshacer."
      onClose={onClose}
      onEdit={() => onEdit(task)}
      onDuplicate={() => onDuplicate(task)}
      onDelete={() => onDelete(task)}
      extraAction={daily && !isTaskDone(task) && onCompleteAll
        ? { label: "Completar toda la tarea", onRun: () => onCompleteAll(task) }
        : undefined}
    />
  );
}

export default TaskDetailSheet;
