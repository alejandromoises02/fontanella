import { setupServer } from 'msw/node';
import {
  availabilityHandler,
  bookingRulesHandler,
  facilitiesHandler,
  ownBookingsHandler,
} from './booking-fixtures';

export const server = setupServer(
  facilitiesHandler(),
  availabilityHandler(),
  bookingRulesHandler(),
  ownBookingsHandler(),
);
