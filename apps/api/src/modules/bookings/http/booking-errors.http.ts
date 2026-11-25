import { ERROR_CODES } from '@fontanella/shared';
import { AppError } from '../../../shared/http/api-error.js';
import { RoomNotAvailableError, RoomNotFoundError } from '../domain/booking-errors.js';
import { BookingRuleError } from '../domain/booking-rule-error.js';

export function toHttpError(error: unknown): unknown {
  if (error instanceof BookingRuleError) {
    return new AppError(422, error.code, error.message);
  }
  if (error instanceof RoomNotAvailableError) {
    return new AppError(409, ERROR_CODES.ROOM_NOT_AVAILABLE, error.message);
  }
  if (error instanceof RoomNotFoundError) {
    return new AppError(404, ERROR_CODES.ROOM_NOT_FOUND, error.message);
  }
  return error;
}
