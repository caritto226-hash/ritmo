-- Ritmo · Datos iniciales. Se ejecuta después de schema.sql.
--
-- Roles de la aplicación:
--   1 = usuario  (el registro público siempre crea usuarios con este rol)
--   2 = soporte  (administra usuarios; se asigna directamente en la base de datos)
--
-- Las categorías por defecto no van aquí: la API las crea para cada usuario la primera vez que
-- consulta las categorías de un módulo.

INSERT INTO `roles` (`id`, `name`) VALUES
(1, 'usuario'),
(2, 'soporte');
