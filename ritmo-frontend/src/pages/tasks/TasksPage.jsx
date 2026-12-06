import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePageState, useShell, useShellRail } from "../../ui/shell/ShellContext";
import useTasks from "../../hooks/data/useTasks";
import useNow from "../../hooks/useNow";
import useCreateIntent from "../../hooks/useCreateIntent";
import usePreferences from "../../hooks/usePreferences";
import { isDailyTask, selectTaskDates } from "../../hooks/data/taskSelectors";
import DatePickerSheet from "../../ui/domain/DatePickerSheet";
import CategoryManager from "../../components/CategoryManager";
import TaskFormModal from "./TaskFormModal";
import TaskDetailSheet from "./TaskDetailSheet";
import TasksWeb from "./TasksWeb";
import TasksMobile from "./TasksMobile";

/**
 * Tareas: web (TareasWeb.dc.html, ≥ 760 px) y móvil (Tareas.dc.html, < 760 px) con los mismos
 * datos (GET /tasks) y manejadores. El rail web cambia lo que lista la tabla:
 * el día elegido (con las vencidas), las próximas o el archivo de completadas.
 */
function TasksPage() {
  const { isWeb, notify, comingSoon } = useShell();
  const { preferences, setPreference } = usePreferences();
  const { weekStart, tasksView } = preferences;
  const now = useNow();
  const location = useLocation();
  const navigate = useNavigate();
  const data = useTasks({ notify });
  const todayKey = now.dateKey;
  const [selectedKey, setSelectedKey] = usePageState("selectedKey", todayKey);
  const [view, setView] = usePageState("view", "day");
  const [form, setForm] = useState(null);
  // Desde /calendar con { openId }: la página se monta con el detalle de esa tarea abierto.
  const [detailId, setDetailId] = useState(() => location.state?.openId ?? null);
  const [pickingDate, setPickingDate] = useState(false);
  const [managingCategories, setManagingCategories] = useState(false);

  useCreateIntent(() => setForm({ task: null }));

  // "Ver" de las vencidas (Hoy móvil): vuelve a hoy, donde el bloque "Vencidas" va arriba.
  const focusOverdue = Boolean(location.state?.focusOverdue);
  useEffect(() => {
    if (!focusOverdue) return;
    setSelectedKey(todayKey);
    setView("day");
    navigate(location.pathname, { replace: true, state: null });
  }, [focusOverdue, todayKey, setSelectedKey, setView, navigate, location.pathname]);

  // Desde /calendar: { date } abre ese día (el detalle con openId ya se abrió al montar).
  const fromCalendar = location.state?.date ? location.state : null;
  useEffect(() => {
    if (!fromCalendar) return;
    setSelectedKey(fromCalendar.date);
    setView("day");
    navigate(location.pathname, { replace: true, state: null });
  }, [fromCalendar, setSelectedKey, setView, navigate, location.pathname]);

  useShellRail([
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Tareas de hoy", shortLabel: "Hoy", icon: "taskCircle", active: view === "day", onClick: () => setView("day") },
    { label: "Próximas", icon: "clock", active: view === "upcoming", onClick: () => setView("upcoming") },
    { label: "Categorías", icon: "tag", onClick: () => setManagingCategories(true) },
    { label: "Archivo de completadas", shortLabel: "Completadas", icon: "archive", active: view === "archive", onClick: () => setView("archive") },
  ]);

  // El detalle se lee de la lista actual: si la tarea cambia o desaparece, la hoja lo refleja.
  const detailTask = data.tasks.find((task) => task.id === detailId) || null;

  function selectDay(dateKey) {
    setSelectedKey(dateKey);
    setView("day");
  }

  // Check de una fila: en una tarea de varios días en modo diario marca solo dateKey (#34); en las
  // demás, la tarea completa.
  function toggle(task, dateKey = selectedKey) {
    if (isDailyTask(task)) data.toggleTaskDay(task, dateKey);
    else data.toggleTask(task);
  }

  const shared = {
    tasks: data.tasks,
    categories: data.categories,
    loading: data.loading,
    error: data.error,
    onRetry: data.reload,
    todayKey,
    selectedKey,
    weekStart,
    now,
    view: tasksView,
    onViewChange: (value) => setPreference("tasksView", value),
    onSelectDay: selectDay,
    onPickDate: () => setPickingDate(true),
    onOpenCalendar: () => navigate("/calendar", { state: { date: selectedKey } }),
    onToggle: toggle,
    isPending: data.isPending,
    onOpen: (task) => setDetailId(task.id),
    onCreate: () => setForm({ task: null }),
  };

  return (
    <>
      {isWeb ? <TasksWeb {...shared} listView={view} comingSoon={comingSoon} /> : <TasksMobile {...shared} />}

      {detailTask && !form && (
        <TaskDetailSheet
          key={detailTask.id}
          task={detailTask}
          onClose={() => setDetailId(null)}
          onEdit={(task) => {
            setDetailId(null);
            setForm({ task });
          }}
          onDuplicate={data.duplicateTask}
          onDelete={data.deleteTask}
          onCompleteAll={async (task) => {
            await data.toggleTask(task);
            setDetailId(null);
          }}
        />
      )}

      {form && (
        <TaskFormModal
          task={form.task}
          defaultDate={selectedKey}
          categories={data.categories}
          onClose={() => setForm(null)}
          onSubmit={data.saveTask}
          onCategoriesChanged={data.reloadCategories}
        />
      )}

      {pickingDate && (
        <DatePickerSheet
          value={selectedKey}
          todayKey={todayKey}
          weekStart={weekStart}
          markedDates={selectTaskDates(data.tasks)}
          onSelect={selectDay}
          onClose={() => setPickingDate(false)}
        />
      )}

      {managingCategories && (
        <CategoryManager
          module="tasks"
          categories={data.categories}
          onClose={() => setManagingCategories(false)}
          onChanged={data.reloadCategories}
        />
      )}
    </>
  );
}

export default TasksPage;
