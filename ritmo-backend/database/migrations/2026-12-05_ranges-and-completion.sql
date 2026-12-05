-- Rangos de fechas y registro de cumplimiento en Tareas y Eventos (Fase 1 · Parte 4).
-- Base de datos: ritmo_organizadorpersonal (MySQL 8 / TiDB).
--
-- Antes de ejecutarla: hacer el respaldo con mysqldump y correr la parte "ANTES" de
-- 2026-12-05_ranges-and-completion-verify.sql. Se ejecuta una sola vez: MySQL 8 no admite
-- ADD COLUMN IF NOT EXISTS. Las sentencias ALTER confirman por sí solas; para volver atrás está
-- 2026-12-05_ranges-and-completion-down.sql.
--
-- Solo agrega columnas que admiten NULL o tienen valor por defecto y una tabla nueva: no cambia
-- ni borra datos existentes, y la API actual sigue funcionando igual antes de desplegar el código
-- nuevo.
--
-- Un ALTER TABLE por columna: TiDB no admite AFTER con una columna que se agrega en el mismo
-- ALTER ("Unknown column 'end_date' in 'tasks'").

-- 1) Tareas.
--    end_date: último día del rango (NULL = tarea de un solo día, la de due_date).
--              Regla (en la API, no en la base): end_date >= due_date.
--    completion_mode: 'once' = se marca una vez para todo el rango (lo de siempre);
--                     'daily' = se marca cada día del rango (task_day_completions).
--    completed_at: cuándo se completó (hora de Bogotá); se llena al completar y se borra al
--                  reabrir. Las tareas ya completadas quedan en NULL: no se sabe cuándo fue.
ALTER TABLE `tasks`
  ADD COLUMN `end_date` DATE NULL DEFAULT NULL AFTER `due_date`;

ALTER TABLE `tasks`
  ADD COLUMN `completion_mode` ENUM('once','daily') CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'once' AFTER `end_date`;

ALTER TABLE `tasks`
  ADD COLUMN `completed_at` DATETIME NULL DEFAULT NULL AFTER `status`;

-- 2) Eventos.
--    end_date: último día del rango (NULL = evento de un solo día, el de event_date).
--              Regla (en la API): end_date >= DATE(event_date). Con rango, duration puede pasar
--              de 1440 minutos.
ALTER TABLE `events`
  ADD COLUMN `end_date` DATE NULL DEFAULT NULL AFTER `event_date`;

-- 3) Checks diarios de las tareas con completion_mode = 'daily': una fila por día marcado.
--    Desmarcar un día borra su fila. Mismo charset, collation y llaves que habit_completions.
--    Sin FK, como el resto de tablas: la API valida que la tarea sea del usuario, que no esté
--    borrada (deleted_at IS NULL) y que el día esté en el rango. Toda lectura hace JOIN con
--    tasks filtrando deleted_at IS NULL; al borrar una tarea (soft delete) sus filas se quedan y
--    vuelven a contar si se restaura.
--    completed_at sin valor por defecto: la API siempre manda la hora de Bogotá
--    (CURRENT_TIMESTAMP sería la hora del servidor, en UTC).
CREATE TABLE IF NOT EXISTS `task_day_completions` (
  `task_id` int NOT NULL,
  `user_id` int NOT NULL,
  `completion_date` date NOT NULL,
  `completed_at` datetime NOT NULL,
  PRIMARY KEY (`task_id`, `completion_date`),
  KEY `idx_task_day_completions_user_date` (`user_id`, `completion_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
