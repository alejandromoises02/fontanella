import { describe, expect, it } from 'vitest';
import { GENERIC_ROOM_PHOTO, roomPhotoFor } from '../../src/booking/room-photos';

describe('roomPhotoFor', () => {
  it('returns the photo of a seeded room', () => {
    expect(roomPhotoFor('20000000-0000-4000-8000-000000000003')).toBe('/rooms/boardroom.jpg');
  });

  it('returns the generic photo for any other room', () => {
    expect(roomPhotoFor('99999999-9999-4999-8999-999999999999')).toBe(GENERIC_ROOM_PHOTO);
    expect(GENERIC_ROOM_PHOTO).toBe('/rooms/generic.jpg');
  });
});
