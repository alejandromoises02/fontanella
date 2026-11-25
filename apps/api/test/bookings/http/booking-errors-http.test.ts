import { describe, expect, it } from 'vitest';
import { CompanyInactiveError } from '../../../src/modules/bookings/domain/booking-errors.js';
import { toHttpError } from '../../../src/modules/bookings/http/booking-errors.http.js';
import { AppError } from '../../../src/shared/http/api-error.js';

describe('booking errors over HTTP', () => {
  it('translates an inactive company into 401 COMPANY_INACTIVE', () => {
    const error = toHttpError(new CompanyInactiveError());

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ statusCode: 401, code: 'COMPANY_INACTIVE' });
  });
});
