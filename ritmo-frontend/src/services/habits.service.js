import api from "./api";

async function getAll() {
  const response = await api.get("/habits");
  return response.data.data;
}

async function create(habitData) {
  const response = await api.post("/habits", habitData);
  return response.data.data;
}

async function update(id, habitData) {
  const response = await api.put(`/habits/${id}`, habitData);
  return response.data.data;
}

// date (YYYY-MM-DD) es opcional: sin ella la API usa hoy.
async function changeStatus(id, status, date) {
  const response = await api.patch(`/habits/${id}/status`, date ? { status, date } : { status });
  return response.data.data;
}

// Avance del día en hábitos de cantidad o tiempo: { amount } fija el valor (0 lo borra) o
// { delta } suma; date opcional como en changeStatus.
async function updateProgress(id, progress) {
  const response = await api.patch(`/habits/${id}/progress`, progress);
  return response.data.data;
}

async function remove(id) {
  const response = await api.delete(`/habits/${id}`);
  return response.data;
}

// Avance registrado entre from y to (YYYY-MM-DD, incluidas): [{ habitId, date, amount, target,
// completedAt, completed }]. Los días sin registro no vienen.
async function getProgress(from, to) {
  const response = await api.get("/habits/progress", { params: { from, to } });
  return response.data.data;
}

// Rachas (GET /habits/stats): { streak: { current, best }, habits: [{ habitId, streak: { current, best } }] }.
// La global cuenta los días en que se cumplieron todos los hábitos que aplicaban; hoy sin cumplir
// no la corta (el día no ha terminado).
async function getStats() {
  const response = await api.get("/habits/stats");
  return response.data.data;
}

export default { getAll, create, update, changeStatus, updateProgress, getProgress, getStats, remove };
