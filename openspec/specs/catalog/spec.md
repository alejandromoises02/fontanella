# catalog Specification

## Purpose

Define las reglas de persistencia del catálogo del sistema: instalaciones, salas, empresas clientes y usuarios. Garantiza en la base de datos la integridad que el resto de las funcionalidades da por supuesta.

## Requirements

### Requirement: Identificadores no adivinables

Toda instalación, sala, empresa y usuario SHALL tener un identificador UUID generado por la base de datos cuando no se provee uno al insertar.

#### Scenario: Identificador generado al insertar

- **WHEN** se inserta una instalación, una sala, una empresa o un usuario sin indicar identificador
- **THEN** el registro queda guardado con un UUID válido

#### Scenario: Fecha de creación registrada

- **WHEN** se inserta cualquier registro del catálogo sin indicar fecha de creación
- **THEN** el registro queda con la fecha y hora de inserción

### Requirement: Nombre de instalación único

Cada instalación SHALL tener un nombre obligatorio y único. La dirección es opcional.

#### Scenario: Instalación sin dirección

- **WHEN** se inserta una instalación con nombre y sin dirección
- **THEN** la instalación queda guardada

#### Scenario: Instalación sin nombre

- **WHEN** se inserta una instalación sin nombre
- **THEN** la base rechaza la inserción

#### Scenario: Nombre de instalación repetido

- **WHEN** se inserta una instalación con el mismo nombre que una existente
- **THEN** la base rechaza la inserción

### Requirement: Sala perteneciente a una instalación

Cada sala SHALL pertenecer a una instalación existente, y su nombre SHALL ser único dentro de esa instalación.

#### Scenario: Sala con instalación inexistente

- **WHEN** se inserta una sala que referencia una instalación que no existe
- **THEN** la base rechaza la inserción

#### Scenario: Mismo nombre en la misma instalación

- **WHEN** se inserta una sala con el nombre de otra sala de la misma instalación
- **THEN** la base rechaza la inserción

#### Scenario: Mismo nombre en distintas instalaciones

- **WHEN** se inserta una sala con el nombre de una sala de otra instalación
- **THEN** la sala queda guardada

### Requirement: Capacidad de sala positiva

La capacidad de cada sala SHALL ser un entero mayor que cero.

#### Scenario: Capacidad cero o negativa

- **WHEN** se inserta una sala con capacidad `0` o negativa
- **THEN** la base rechaza la inserción

### Requirement: Tiempo de preparación en bloques de 30 minutos

El tiempo de preparación entre reservas de una sala SHALL valer `0` por defecto y SHALL ser un múltiplo de 30 minutos no negativo.

#### Scenario: Tiempo de preparación por defecto

- **WHEN** se inserta una sala sin indicar tiempo de preparación
- **THEN** la sala queda con tiempo de preparación `0`

#### Scenario: Tiempo de preparación válido

- **WHEN** se inserta una sala con tiempo de preparación de `30` o `60` minutos
- **THEN** la sala queda guardada

#### Scenario: Tiempo de preparación inválido

- **WHEN** se inserta una sala con tiempo de preparación de `15` o `-30` minutos
- **THEN** la base rechaza la inserción

### Requirement: Nombre de empresa único entre las activas

El nombre de cada empresa SHALL ser obligatorio y único entre las empresas activas, sin distinguir mayúsculas de minúsculas. Una empresa dada de baja no bloquea su nombre.

#### Scenario: Empresa sin nombre

- **WHEN** se inserta una empresa sin nombre
- **THEN** la base rechaza la inserción

#### Scenario: Nombre repetido con otras mayúsculas

- **WHEN** existe la empresa activa `Acme` y se inserta la empresa `ACME`
- **THEN** la base rechaza la inserción

#### Scenario: Nombre de una empresa dada de baja

- **WHEN** la empresa `Acme` fue dada de baja y se inserta una nueva empresa `Acme`
- **THEN** la nueva empresa queda guardada como activa

### Requirement: Baja lógica de empresas

Una empresa SHALL considerarse activa mientras no tenga fecha de baja. La baja SHALL registrarse con su fecha y SHALL conservar la empresa y sus usuarios en la base.

#### Scenario: Empresa nueva activa

- **WHEN** se inserta una empresa sin fecha de baja
- **THEN** la empresa queda activa

#### Scenario: Baja conserva el registro

- **WHEN** se registra la fecha de baja de una empresa
- **THEN** la empresa y sus usuarios siguen existiendo en la base

### Requirement: Rol de usuario válido

El rol de cada usuario SHALL ser `client` o `admin`. Su nombre SHALL ser obligatorio.

#### Scenario: Rol desconocido

- **WHEN** se inserta un usuario con un rol distinto de `client` y `admin`
- **THEN** la base rechaza la inserción

#### Scenario: Usuario sin nombre

- **WHEN** se inserta un usuario sin nombre
- **THEN** la base rechaza la inserción

### Requirement: Coherencia entre rol y empresa

Un usuario `client` SHALL pertenecer a una empresa existente, y un usuario `admin` SHALL NOT pertenecer a ninguna empresa.

#### Scenario: Cliente sin empresa

- **WHEN** se inserta un usuario `client` sin empresa
- **THEN** la base rechaza la inserción

#### Scenario: Administrador con empresa

- **WHEN** se inserta un usuario `admin` asociado a una empresa
- **THEN** la base rechaza la inserción

#### Scenario: Cliente con empresa inexistente

- **WHEN** se inserta un usuario `client` que referencia una empresa que no existe
- **THEN** la base rechaza la inserción

#### Scenario: Usuarios válidos

- **WHEN** se inserta un usuario `client` con una empresa existente y un usuario `admin` sin empresa
- **THEN** ambos usuarios quedan guardados

### Requirement: Email de usuario único

El email de cada usuario SHALL ser obligatorio y único, sin distinguir mayúsculas de minúsculas.

#### Scenario: Email repetido con otras mayúsculas

- **WHEN** existe un usuario con email `ana@acme.com` y se inserta otro con `Ana@Acme.com`
- **THEN** la base rechaza la inserción

#### Scenario: Usuario sin email

- **WHEN** se inserta un usuario sin email
- **THEN** la base rechaza la inserción
