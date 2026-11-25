import type { SessionUser } from '@fontanella/shared';

export interface Section {
  label: string;
  to: string;
  end: boolean;
}

export const SECTIONS: Record<SessionUser['role'], Section[]> = {
  client: [
    { label: 'Reservar', to: '/', end: true },
    { label: 'Mis reservas', to: '/my-bookings', end: false },
  ],
  admin: [
    { label: 'Reservas', to: '/admin', end: true },
    { label: 'Empresas', to: '/admin/companies', end: false },
    { label: 'Métricas', to: '/admin/metrics', end: false },
  ],
};
