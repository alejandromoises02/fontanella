import { ERROR_CODES } from '@fontanella/shared';
import { AppError } from '../../shared/http/api-error.js';
import { addLocalDays, localTimeToInstant, toLocalParts } from '../bookings/domain/local-time.js';

const MAX_DAYS_AHEAD = 90;
const NOON_MINUTES = 12 * 60;

export function validateAvailabilityDate(date: string, now: Date): void {
  const { isoWeekday } = toLocalParts(localTimeToInstant(date, NOON_MINUTES));
  if (isoWeekday > 5) {
    throw new AppError(
      422,
      ERROR_CODES.OUTSIDE_BUSINESS_HOURS,
      'Availability is only offered Monday to Friday',
    );
  }
  const today = toLocalParts(now).date;
  if (date < today) {
    throw new AppError(422, ERROR_CODES.BOOKING_IN_PAST, 'The date is in the past');
  }
  if (date > addLocalDays(today, MAX_DAYS_AHEAD)) {
    throw new AppError(
      422,
      ERROR_CODES.BOOKING_TOO_FAR_AHEAD,
      'Availability is offered up to 90 days in advance',
    );
  }
}
