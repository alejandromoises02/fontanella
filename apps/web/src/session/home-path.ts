import type { SessionUser } from '@fontanella/shared';

const HOME_PATHS: Record<SessionUser['role'], string> = {
  client: '/',
  admin: '/admin',
};

export function homePathFor(role: SessionUser['role']): string {
  return HOME_PATHS[role];
}
