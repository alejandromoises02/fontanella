import { ERROR_CODES } from '@fontanella/shared';
import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '../../src/api/api-request';
import { errorMessages } from '../../src/errors/error-messages';
import {
  CONNECTION_ERROR_MESSAGE,
  GENERIC_ERROR_MESSAGE,
  getErrorMessage,
} from '../../src/errors/get-error-message';

describe('getErrorMessage', () => {
  it('translates ROOM_NOT_AVAILABLE', () => {
    const error = new ApiError({ status: 409, code: 'ROOM_NOT_AVAILABLE', requestId: 'r1' });

    expect(getErrorMessage(error)).toBe('La sala ya está reservada en ese horario.');
  });

  it('translates OUTSIDE_BUSINESS_HOURS', () => {
    const error = new ApiError({ status: 422, code: 'OUTSIDE_BUSINESS_HOURS', requestId: 'r1' });

    expect(getErrorMessage(error)).toBe(
      'Fuera del horario disponible: lunes a viernes de 8 a 20 h.',
    );
  });

  it('translates INVALID_DURATION without a fixed maximum', () => {
    const error = new ApiError({ status: 422, code: 'INVALID_DURATION', requestId: 'r1' });

    expect(getErrorMessage(error)).toBe(
      'La reserva debe durar al menos 30 minutos, terminar el mismo día y no superar la duración máxima permitida.',
    );
  });

  it('uses the generic message for a response outside the error format', () => {
    const error = new ApiError({ status: 502, code: null, requestId: null });

    expect(getErrorMessage(error)).toBe(
      'Ocurrió un error inesperado. Vuelva a intentarlo más tarde.',
    );
    expect(GENERIC_ERROR_MESSAGE).toBe(
      'Ocurrió un error inesperado. Vuelva a intentarlo más tarde.',
    );
  });

  it('uses the generic message for an unknown error', () => {
    expect(getErrorMessage(new Error('boom'))).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('uses the connection message for a network failure', () => {
    expect(getErrorMessage(new NetworkError())).toBe(
      'No se pudo conectar con el servidor. Revise su conexión y vuelva a intentarlo.',
    );
    expect(CONNECTION_ERROR_MESSAGE).toBe(
      'No se pudo conectar con el servidor. Revise su conexión y vuelva a intentarlo.',
    );
  });

  it('has a Spanish message for every shared error code', () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(errorMessages[code], code).toMatch(/\S/);
    }
  });
});
