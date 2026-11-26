import { bookingRulesResponseSchema } from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { BookingRulesConfig } from '../../../shared/config.js';

export interface BookingRulesRoutesOptions {
  bookingRules: BookingRulesConfig;
}

export const bookingRulesRoutes: FastifyPluginAsyncZod<BookingRulesRoutesOptions> = async (
  app,
  { bookingRules },
) => {
  app.get(
    '/booking-rules',
    {
      config: { access: 'authenticated' },
      schema: {
        summary: 'Booking rules configured for this installation',
        description:
          'maxDurationMinutes is the maximum booking duration in minutes, or null when there is no maximum.',
        response: { 200: bookingRulesResponseSchema },
      },
    },
    async () => ({ maxDurationMinutes: bookingRules.maxDurationMinutes }),
  );
};
