import { ApiError, NetworkError } from '../api/api-request';
import { errorMessages } from './error-messages';

export const GENERIC_ERROR_MESSAGE = 'Ocurrió un error inesperado. Vuelva a intentarlo más tarde.';
export const CONNECTION_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revise su conexión y vuelva a intentarlo.';

export function getErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return CONNECTION_ERROR_MESSAGE;
  }
  if (error instanceof ApiError && error.code) {
    return errorMessages[error.code] ?? GENERIC_ERROR_MESSAGE;
  }
  return GENERIC_ERROR_MESSAGE;
}
