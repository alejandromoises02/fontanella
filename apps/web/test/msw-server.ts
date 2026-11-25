import { setupServer } from 'msw/node';
import { availabilityHandler, facilitiesHandler } from './booking-fixtures';

export const server = setupServer(facilitiesHandler(), availabilityHandler());
