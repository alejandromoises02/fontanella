import type { ErrorCode } from '@fontanella/shared';

export const errorMessages: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Algunos datos no son válidos. Revise los campos y vuelva a intentarlo.',
  NOT_FOUND: 'No se encontró lo que busca.',
  PAYLOAD_TOO_LARGE: 'La solicitud es demasiado grande.',
  RATE_LIMITED: 'Demasiados intentos. Espere un momento y vuelva a intentarlo.',
  INTERNAL_ERROR: 'Ocurrió un error en el servidor. Vuelva a intentarlo más tarde.',
  UNAUTHENTICATED: 'Su sesión venció. Inicie sesión de nuevo.',
  COMPANY_INACTIVE: 'Su empresa fue dada de baja. Comuníquese con la administración.',
  FORBIDDEN: 'No tiene permiso para realizar esta acción.',
  INVALID_TIME_SLOT: 'Los horarios deben ser en bloques de 30 minutos.',
  INVALID_DURATION:
    'La reserva debe durar al menos 30 minutos, terminar el mismo día y no superar la duración máxima permitida.',
  OUTSIDE_BUSINESS_HOURS: 'Fuera del horario disponible: lunes a viernes de 8 a 20 h.',
  BOOKING_IN_PAST: 'No se puede reservar en una fecha u horario pasado.',
  BOOKING_TOO_FAR_AHEAD: 'Solo se puede reservar con hasta 90 días de anticipación.',
  ROOM_NOT_AVAILABLE: 'La sala ya está reservada en ese horario.',
  ROOM_NOT_FOUND: 'La sala no existe.',
  FACILITY_NOT_FOUND: 'La instalación no existe.',
  BOOKING_NOT_FOUND: 'La reserva no existe.',
  BOOKING_ALREADY_CANCELLED: 'La reserva ya estaba cancelada.',
  BOOKING_ALREADY_STARTED: 'No se puede cancelar una reserva que ya comenzó.',
  CANCELLATION_REASON_REQUIRED: 'Indique el motivo de la cancelación.',
  COMPANY_NOT_FOUND: 'La empresa no existe.',
  COMPANY_NAME_TAKEN: 'Ya existe una empresa con ese nombre.',
};
