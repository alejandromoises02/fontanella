import { describe, expect, it } from 'vitest';
import { CancellationReasonRequiredError } from '../../../src/modules/bookings/domain/booking-errors.js';
import { normalizeCancellationReason } from '../../../src/modules/bookings/domain/cancellation.js';

describe('normalizeCancellationReason', () => {
  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['only spaces', '   '],
  ])('requires a reason when it is %s', (_label, reason) => {
    expect(() => normalizeCancellationReason(reason)).toThrow(CancellationReasonRequiredError);
  });

  it('trims the reason', () => {
    expect(normalizeCancellationReason('  Mantenimiento de urgencia  ')).toBe(
      'Mantenimiento de urgencia',
    );
  });
});
