# Spec Delta

## ADDED Requirements

### Requirement: Empresa activa al crear

Una reserva SHALL NOT crearse para una empresa dada de baja, aunque la baja se confirme mientras la solicitud está en curso. En ese caso la respuesta SHALL ser `401` con código `COMPANY_INACTIVE`. Ante una reserva y una baja simultáneas, la reserva SHALL rechazarse o quedar cancelada por la baja; nunca SHALL quedar confirmada una reserva futura de una empresa dada de baja.

#### Scenario: Reserva y baja simultáneas

- **WHEN** un cliente envía varias reservas futuras al mismo tiempo que el administrador da de baja su empresa
- **THEN** cada reserva responde `201` o `401` con código `COMPANY_INACTIVE`
- **AND** después de la baja la empresa no tiene reservas futuras confirmadas
