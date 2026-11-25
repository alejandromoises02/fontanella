export class RoomNotAvailableError extends Error {
  constructor() {
    super('The room is already booked for that time slot');
    this.name = 'RoomNotAvailableError';
  }
}

export class RoomNotFoundError extends Error {
  constructor() {
    super('The room does not exist');
    this.name = 'RoomNotFoundError';
  }
}

export class BookingNotFoundError extends Error {
  constructor() {
    super('The booking does not exist');
    this.name = 'BookingNotFoundError';
  }
}

export class BookingAlreadyCancelledError extends Error {
  constructor() {
    super('The booking was already cancelled');
    this.name = 'BookingAlreadyCancelledError';
  }
}

export class BookingAlreadyStartedError extends Error {
  constructor() {
    super('A booking that already started cannot be cancelled');
    this.name = 'BookingAlreadyStartedError';
  }
}

export class CancellationReasonRequiredError extends Error {
  constructor() {
    super('A cancellation reason is required');
    this.name = 'CancellationReasonRequiredError';
  }
}

export class CompanyInactiveError extends Error {
  constructor() {
    super('The company is no longer active');
    this.name = 'CompanyInactiveError';
  }
}
