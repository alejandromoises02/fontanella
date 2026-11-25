# demo-seed Specification

## Purpose

Define el contenido mínimo con el que se carga la base para usar y demostrar el sistema, y garantiza que la carga pueda repetirse sin duplicar ni romper datos.

## Requirements

### Requirement: Instalaciones y salas de demostración

El seed SHALL crear al menos dos instalaciones, cada una con al menos dos salas de capacidades distintas. Todas las salas SHALL quedar con tiempo de preparación `0`.

#### Scenario: Catálogo de salas cargado

- **WHEN** se ejecuta el seed sobre una base migrada y vacía
- **THEN** existen al menos dos instalaciones
- **AND** cada instalación tiene al menos dos salas con capacidades distintas
- **AND** todas las salas tienen tiempo de preparación `0`

### Requirement: Empresas y usuarios de demostración

El seed SHALL crear al menos cuatro empresas activas, exactamente un usuario `client` por cada una de ellas y exactamente un usuario `admin`.

#### Scenario: Usuarios disponibles para el login de demostración

- **WHEN** se ejecuta el seed sobre una base migrada y vacía
- **THEN** existen al menos cuatro empresas activas
- **AND** cada empresa tiene exactamente un usuario `client`
- **AND** existe exactamente un usuario `admin`

### Requirement: Seed repetible

Ejecutar el seed más de una vez SHALL dejar la base con el mismo contenido que una única ejecución, sin errores ni registros duplicados, y SHALL conservar los identificadores existentes.

#### Scenario: Segunda ejecución del seed

- **WHEN** se ejecuta el seed dos veces seguidas
- **THEN** la segunda ejecución termina sin error
- **AND** la cantidad de instalaciones, salas, empresas y usuarios es la misma que tras la primera
- **AND** los identificadores de los registros no cambian
