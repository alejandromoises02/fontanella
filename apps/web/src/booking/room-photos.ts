export const GENERIC_ROOM_PHOTO = '/rooms/generic.jpg';

const ROOM_PHOTOS: Record<string, string> = {
  '20000000-0000-4000-8000-000000000001': '/rooms/focus.jpg',
  '20000000-0000-4000-8000-000000000002': '/rooms/studio.jpg',
  '20000000-0000-4000-8000-000000000003': '/rooms/boardroom.jpg',
  '20000000-0000-4000-8000-000000000004': '/rooms/harbor.jpg',
  '20000000-0000-4000-8000-000000000005': '/rooms/lighthouse.jpg',
};

export function roomPhotoFor(roomId: string): string {
  return ROOM_PHOTOS[roomId] ?? GENERIC_ROOM_PHOTO;
}
