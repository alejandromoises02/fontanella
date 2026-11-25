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
