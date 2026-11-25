import { ERROR_CODES } from '@fontanella/shared';
import { AppError } from '../../../shared/http/api-error.js';
import {
  BookingAlreadyCancelledError,
  BookingAlreadyStartedError,
  BookingNotFoundError,
  RoomNotAvailableError,
  CancellationReasonRequiredError,
  CompanyInactiveError,
  RoomNotFoundError,
} from '../domain/booking-errors.js';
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
  if (error instanceof BookingNotFoundError) {
    return new AppError(404, ERROR_CODES.BOOKING_NOT_FOUND, error.message);
  }
  if (error instanceof BookingAlreadyCancelledError) {
    return new AppError(409, ERROR_CODES.BOOKING_ALREADY_CANCELLED, error.message);
  }
  if (error instanceof BookingAlreadyStartedError) {
    return new AppError(422, ERROR_CODES.BOOKING_ALREADY_STARTED, error.message);
  }
  if (error instanceof CompanyInactiveError) {
    return new AppError(401, ERROR_CODES.COMPANY_INACTIVE, error.message);
  }
  if (error instanceof CancellationReasonRequiredError) {
    return new AppError(400, ERROR_CODES.CANCELLATION_REASON_REQUIRED, error.message);
  }
  return error;
}
