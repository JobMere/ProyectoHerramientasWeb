-- =========================================================
-- DATOS DEMO - BARBERHUB
-- Base requerida: barberias_db
-- =========================================================

USE barberias_db;
SET NAMES utf8mb4;

-- =========================================================
-- LIMPIEZA DE UNA EJECUCIÓN ANTERIOR FALLIDA
-- =========================================================

ROLLBACK;

SET SQL_SAFE_UPDATES = 1;

DROP TEMPORARY TABLE IF EXISTS servicios_demo;
DROP TEMPORARY TABLE IF EXISTS barberias_demo;


-- =========================================================
-- BARBERÍAS DEMO
-- =========================================================

CREATE TEMPORARY TABLE barberias_demo (
    correo VARCHAR(150) PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    zona VARCHAR(100) NOT NULL,
    descripcion VARCHAR(500) NOT NULL,
    foto_url VARCHAR(500) NOT NULL
)
DEFAULT CHARACTER SET utf8mb4
COLLATE utf8mb4_0900_ai_ci;


INSERT INTO barberias_demo (
    correo,
    nombre,
    zona,
    descripcion,
    foto_url
)
VALUES

(
    'urban-cuts@barberhub.example',
    'Urban Cuts',
    'San Isidro',
    'Barbería moderna especializada en cortes urbanos, fade y barba.',
    'assets/images/urban-cuts.png'
),

(
    'legendary-barbers@barberhub.example',
    'Legendary Barbers',
    'Santiago de Surco',
    'Barbería premium especializada en cortes clásicos y modernos.',
    'assets/images/legendary-barbers.png'
),

(
    'elite-barberia@barberhub.example',
    'Élite Barbería',
    'La Molina',
    'Servicio premium de barbería y cuidado masculino.',
    'assets/images/elite-barberia.png'
),

(
    'classic-barber-house@barberhub.example',
    'Classic Barber House',
    'Miraflores',
    'Especialistas en estilos clásicos, barba y cuidado masculino.',
    'assets/images/barber-club.png'
);


-- =========================================================
-- SERVICIOS DEMO
-- =========================================================

CREATE TEMPORARY TABLE servicios_demo (
    correo VARCHAR(150) NOT NULL,
    servicio VARCHAR(100) NOT NULL,
    precio DECIMAL(10,2) NOT NULL
)
DEFAULT CHARACTER SET utf8mb4
COLLATE utf8mb4_0900_ai_ci;


INSERT INTO servicios_demo (
    correo,
    servicio,
    precio
)
VALUES

(
    'urban-cuts@barberhub.example',
    'Fade',
    35.00
),

(
    'urban-cuts@barberhub.example',
    'Barba',
    25.00
),

(
    'legendary-barbers@barberhub.example',
    'Corte clásico',
    30.00
),

(
    'legendary-barbers@barberhub.example',
    'Fade',
    40.00
),

(
    'elite-barberia@barberhub.example',
    'Corte moderno',
    40.00
),

(
    'elite-barberia@barberhub.example',
    'Barba',
    30.00
),

(
    'classic-barber-house@barberhub.example',
    'Corte clásico',
    28.00
),

(
    'classic-barber-house@barberhub.example',
    'Barba',
    22.00
);


-- =========================================================
-- INICIO DE TRANSACCIÓN
-- =========================================================

SET SQL_SAFE_UPDATES = 0;

START TRANSACTION;


-- =========================================================
-- EVITAR DUPLICADOS
-- Si ya existe una barbería con el mismo nombre
-- o el usuario demo, no se vuelve a crear.
-- =========================================================

DELETE demo
FROM barberias_demo demo

LEFT JOIN barberias b
    ON b.nombre = demo.nombre

LEFT JOIN usuarios u
    ON u.correo = demo.correo

WHERE
    b.id_barberia IS NOT NULL
    OR u.id_usuario IS NOT NULL;


-- =========================================================
-- ZONAS
-- =========================================================

INSERT INTO Zonas (Nombre)

SELECT DISTINCT
    demo.zona

FROM barberias_demo demo

WHERE NOT EXISTS (

    SELECT 1

    FROM Zonas z

    WHERE z.Nombre = demo.zona

);


-- =========================================================
-- SERVICIOS
-- =========================================================

INSERT INTO servicios (
    nombre,
    activo
)

SELECT DISTINCT
    sd.servicio,
    TRUE

FROM servicios_demo sd

JOIN barberias_demo demo
    ON demo.correo = sd.correo

WHERE NOT EXISTS (

    SELECT 1

    FROM servicios existente

    WHERE existente.nombre = sd.servicio

);


-- Si alguno de estos servicios ya existía pero estaba
-- desactivado, se vuelve a activar para la demostración.

UPDATE servicios existente

JOIN (
    SELECT DISTINCT servicio
    FROM servicios_demo
) demo

    ON demo.servicio = existente.nombre

SET existente.activo = TRUE;


-- =========================================================
-- USUARIOS DEMO
-- =========================================================
-- Estos usuarios no podrán iniciar sesión porque activo = FALSE.
-- Solo sirven como propietarios de las barberías demo.
-- fecha_registro es obligatorio en la estructura actual.

INSERT INTO usuarios (
    nombres,
    apellidos,
    correo,
    password_hash,
    rol,
    activo,
    fecha_registro
)

SELECT
    'BarberHub',
    'Demostración',
    demo.correo,

    '$2a$10$Ew8II1e9nvI7FrlCS/WgYuTzydYdil1AP4W0HK1l43kwgPd8gSBDC',

    'BARBERIA',
    FALSE,
    NOW()

FROM barberias_demo demo;


-- =========================================================
-- BARBERÍAS
-- =========================================================

INSERT INTO barberias (
    nombre,
    descripcion,
    direccion,
    foto_url,
    activo,
    id_usuario,
    id_zona
)

SELECT

    demo.nombre,

    demo.descripcion,

    'Lima',

    demo.foto_url,

    TRUE,

    u.id_usuario,

    (
        SELECT MIN(z.ID_Zonas)

        FROM Zonas z

        WHERE z.Nombre = demo.zona
    )

FROM barberias_demo demo

JOIN usuarios u
    ON u.correo = demo.correo;


-- =========================================================
-- SERVICIOS Y PRECIOS DE CADA BARBERÍA
-- =========================================================

INSERT INTO barberia_servicios (
    id_barberia,
    id_servicio,
    precio,
    activo
)

SELECT

    b.id_barberia,

    s.id_servicio,

    sd.precio,

    TRUE

FROM servicios_demo sd

JOIN barberias_demo demo
    ON demo.correo = sd.correo

JOIN usuarios u
    ON u.correo = demo.correo

JOIN barberias b
    ON b.id_usuario = u.id_usuario

JOIN servicios s
    ON s.nombre = sd.servicio
    AND s.activo = TRUE;


-- =========================================================
-- CONFIRMAR CAMBIOS
-- =========================================================

COMMIT;


-- =========================================================
-- RESTAURAR CONFIGURACIÓN
-- =========================================================

SET SQL_SAFE_UPDATES = 1;


-- =========================================================
-- ELIMINAR TABLAS TEMPORALES
-- =========================================================

DROP TEMPORARY TABLE IF EXISTS servicios_demo;
DROP TEMPORARY TABLE IF EXISTS barberias_demo;


-- =========================================================
-- VERIFICACIÓN
-- =========================================================

SELECT
    id_barberia,
    nombre,
    descripcion,
    direccion,
    foto_url,
    activo
FROM barberias
ORDER BY id_barberia;


SELECT
    b.nombre AS barberia,
    s.nombre AS servicio,
    bs.precio,
    bs.activo

FROM barberia_servicios bs

JOIN barberias b
    ON b.id_barberia = bs.id_barberia

JOIN servicios s
    ON s.id_servicio = bs.id_servicio

ORDER BY
    b.nombre,
    s.nombre;