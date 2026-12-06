import { useCallback, useEffect, useState } from "react";
import categoriesService from "../services/categories.service";
import expensesService from "../services/expenses.service";
import { submitTask } from "../hooks/data/useTasks";
import { submitEvent } from "../hooks/data/useEvents";
import TaskFormModal from "../pages/tasks/TaskFormModal";
import EventFormModal from "../pages/events/EventFormModal";
import ExpenseFormModal from "../pages/finance/ExpenseFormModal";

const MODULE_OF = { task: "tasks", event: "events", expense: "finance" };
const DONE_TEXT = { task: "Tarea creada.", event: "Evento creado.", expense: "Movimiento guardado." };
const FALLBACK = {
  task: "No se pudo guardar la tarea",
  event: "No se pudo guardar el evento",
  expense: "No se pudo guardar el movimiento",
};

function apiError(error, kind) {
  return new Error(error?.response?.data?.message || FALLBACK[kind], { cause: error });
}

/**
 * "Nueva actividad" (ENTREGA_FASE3 3.7): Nueva tarea, Nuevo evento y Nuevo movimiento se abren
 * encima de la pantalla actual, sin navegar al módulo. Carga las categorías del módulo, guarda
 * con los mismos cuerpos que las páginas (submitTask, submitEvent, expensesService) y avisa con
 * onSaved para que la pantalla vuelva a pedir sus datos.
 */
function ShellCreateForm({ kind, defaultDate, notify, onClose, onSaved }) {
  const [categories, setCategories] = useState([]);
  const module = MODULE_OF[kind];

  const loadCategories = useCallback(async () => {
    try {
      setCategories((await categoriesService.getAll(module)) ?? []);
    } catch {
      // Sin categorías el formulario funciona igual (son opcionales salvo en movimientos, que lo avisa).
    }
  }, [module]);

  useEffect(() => {
    let active = true;
    categoriesService.getAll(module)
      .then((data) => active && setCategories(data ?? []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [module]);

  async function save(run) {
    try {
      await run();
    } catch (error) {
      throw apiError(error, kind);
    }
    notify?.(DONE_TEXT[kind]);
    onSaved?.();
  }

  const common = { categories, onClose, onCategoriesChanged: loadCategories };

  if (kind === "task") {
    return <TaskFormModal {...common} defaultDate={defaultDate} onSubmit={(form) => save(() => submitTask(form, null))} />;
  }
  if (kind === "event") {
    return <EventFormModal {...common} defaultDate={defaultDate} onSubmit={(form) => save(() => submitEvent(form, null))} />;
  }
  return (
    <ExpenseFormModal
      {...common}
      mode={{ type: "expense" }}
      onSubmit={(request) => save(() => (
        request.kind === "createRecurrence"
          ? expensesService.createRecurrence(request.payload)
          : expensesService.create(request.payload)
      ))}
    />
  );
}

export default ShellCreateForm;
