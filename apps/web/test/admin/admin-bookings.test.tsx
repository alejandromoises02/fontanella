import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminBookingsHandler,
  adminRecord,
  cancelledByAdmin,
  cancelledByClient,
  COMPANY,
  companiesHandler,
  maintenanceBlock,
} from '../admin-fixtures';
import { ROOM } from '../booking-fixtures';
import { adminUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { simulateNarrowScreen } from '../narrow-screen';
import { renderApp } from '../render-app';

const RIVERSIDE = '10000000-0000-4000-8000-000000000002';
const DOWNTOWN = '10000000-0000-4000-8000-000000000001';

function trackQueries() {
  const queries: URLSearchParams[] = [];
  return {
    queries,
    last: () => Object.fromEntries(queries.at(-1)?.entries() ?? []),
    onRequest: (query: URLSearchParams) => queries.push(query),
  };
}

async function openAdmin(path = '/admin') {
  const rendered = renderApp(path);
  await screen.findByRole('heading', { name: 'Reservas' });
  return rendered;
}

async function chooseOption(
  user: ReturnType<typeof renderApp>['user'],
  label: string,
  option: string,
) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser), companiesHandler());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Admin bookings list', () => {
  it('opens with the records from today, first page of 20', async () => {
    const tracker = trackQueries();
    server.use(
      adminBookingsHandler(
        [
          adminRecord(),
          adminRecord({
            company: { ...COMPANY.brightline },
            room: { id: ROOM.focus, name: 'Focus' },
          }),
        ],
        { onRequest: tracker.onRequest },
      ),
    );
    await openAdmin();

    const table = await screen.findByRole('table', { name: 'Reservas' });
    const rows = within(table).getAllByRole('row').slice(1);

    expect(tracker.last()).toEqual({ from: '2026-11-26', page: '1', pageSize: '20' });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Atlas Consulting');
    expect(rows[0]).toHaveTextContent('jue 26/11');
    expect(rows[0]).toHaveTextContent('14:00 a 14:30');
    expect(rows[1]).toHaveTextContent('Brightline Studio');
  });

  it('requests the chosen page', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { total: 64, onRequest: tracker.onRequest }));
    const { user } = await openAdmin();
    await screen.findByRole('table', { name: 'Reservas' });

    await user.click(screen.getByRole('button', { name: '2' }));

    await waitFor(() => expect(tracker.last().page).toBe('2'));
  });

  it('shows a message when there are no records', async () => {
    server.use(adminBookingsHandler([]));
    await openAdmin();

    expect(
      await screen.findByText('No hay reservas que coincidan con los filtros.'),
    ).toBeInTheDocument();
  });
});

describe('Admin record data', () => {
  it('shows a block with its type instead of a company', async () => {
    server.use(adminBookingsHandler([maintenanceBlock()]));
    await openAdmin();

    const row = within(await screen.findByRole('table', { name: 'Reservas' })).getAllByRole(
      'row',
    )[1];

    expect(row).toHaveTextContent('Focus');
    expect(row).toHaveTextContent('Downtown');
    expect(row).toHaveTextContent('Bloqueo · Mantenimiento');
    expect(row).toHaveTextContent('Cambio de proyector');
    expect(row).toHaveTextContent('por Laura Fontanella');
    expect(row).toHaveTextContent('Confirmada');
  });

  it('shows who cancelled a booking without a reason', async () => {
    server.use(adminBookingsHandler([cancelledByClient()]));
    await openAdmin();

    const row = within(await screen.findByRole('table', { name: 'Reservas' })).getAllByRole(
      'row',
    )[1];

    expect(row).toHaveTextContent('Cancelada');
    expect(row).toHaveTextContent('Cancelada por Diego Paz');
  });

  it('shows the reason of a cancellation by the administration', async () => {
    server.use(adminBookingsHandler([cancelledByAdmin()]));
    await openAdmin();

    const row = within(await screen.findByRole('table', { name: 'Reservas' })).getAllByRole(
      'row',
    )[1];

    expect(row).toHaveTextContent('Mantenimiento de urgencia');
  });
});

describe('Admin list filters', () => {
  it('sends the company and the status and goes back to page 1', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { total: 64, onRequest: tracker.onRequest }));
    const { user } = await openAdmin('/admin?page=2');
    await screen.findByRole('table', { name: 'Reservas' });

    await chooseOption(user, 'Empresa', 'Atlas Consulting');
    await chooseOption(user, 'Estado', 'Cancelada');

    await waitFor(() =>
      expect(tracker.last()).toEqual({
        from: '2026-11-26',
        companyId: COMPANY.atlas.id,
        status: 'cancelled',
        page: '1',
        pageSize: '20',
      }),
    );
  });

  it('enables the room filter only with a facility and offers its rooms', async () => {
    server.use(adminBookingsHandler([adminRecord()]));
    const { user } = await openAdmin();

    expect(await screen.findByRole('combobox', { name: 'Sala' })).toBeDisabled();

    await chooseOption(user, 'Instalación', 'Riverside');
    await user.click(screen.getByRole('combobox', { name: 'Sala' }));

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Harbor', 'Lighthouse']);
  });

  it('drops the room when the facility changes', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    const { user } = await openAdmin(`/admin?facility=${RIVERSIDE}&room=${ROOM.harbor}`);
    await waitFor(() => expect(tracker.last().roomId).toBe(ROOM.harbor));

    await chooseOption(user, 'Instalación', 'Downtown');

    await waitFor(() => expect(tracker.last().facilityId).toBe(DOWNTOWN));
    expect(tracker.last().roomId).toBeUndefined();
  });

  it('goes back to the initial filters', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    const { user } = await openAdmin(
      `/admin?company=${COMPANY.atlas.id}&status=cancelled&type=booking&page=3`,
    );
    await waitFor(() => expect(tracker.last().companyId).toBe(COMPANY.atlas.id));

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    await waitFor(() =>
      expect(tracker.last()).toEqual({ from: '2026-11-26', page: '1', pageSize: '20' }),
    );
  });

  it('lists the whole history when "Desde" is cleared', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    const { user } = await openAdmin();
    await screen.findByRole('table', { name: 'Reservas' });

    await user.click(screen.getByRole('button', { name: 'Borrar Desde' }));

    await waitFor(() => expect(tracker.last()).toEqual({ page: '1', pageSize: '20' }));
  });

  it('sends the dates, the facility, the room and the type', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    await openAdmin(
      `/admin?from=2026-11-01&to=2026-11-30&facility=${RIVERSIDE}&room=${ROOM.harbor}&type=block`,
    );

    await waitFor(() =>
      expect(tracker.last()).toEqual({
        from: '2026-11-01',
        to: '2026-11-30',
        facilityId: RIVERSIDE,
        roomId: ROOM.harbor,
        type: 'block',
        page: '1',
        pageSize: '20',
      }),
    );
  });
});

describe('Admin list on narrow screens', () => {
  let restoreScreen: () => void;

  beforeEach(() => {
    restoreScreen = simulateNarrowScreen();
  });

  afterEach(() => {
    restoreScreen();
  });

  it('stacks the records and counts the chosen filters', async () => {
    server.use(adminBookingsHandler([adminRecord(), maintenanceBlock()]));
    const { user } = await openAdmin();

    const list = await screen.findByRole('list', { name: 'Reservas' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getAllByRole('listitem')[1]).toHaveTextContent('Cambio de proyector');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Empresa' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    await chooseOption(user, 'Empresa', 'Atlas Consulting');

    expect(await screen.findByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument();
  });
});

describe('Today in the filter calendars', () => {
  it('highlights today in the "Desde" and "Hasta" calendars', async () => {
    server.use(adminBookingsHandler([adminRecord()]));
    const { user } = await openAdmin();
    await screen.findByRole('table', { name: 'Reservas' });

    for (const label of ['Desde', 'Hasta']) {
      await user.click(screen.getByRole('button', { name: label }));
      const today = await screen.findByRole('button', { name: 'jueves, 26 de noviembre' });
      expect(today).toHaveAttribute('data-today');
      expect(today).toHaveAttribute('data-highlight-today');
      await user.keyboard('{Escape}');
    }
  });
});

describe('Completed bookings', () => {
  it('shows a booking that already started as completed', async () => {
    server.use(
      adminBookingsHandler([
        adminRecord({ startsAt: '2026-11-26T11:00:00.000Z', endsAt: '2026-11-26T12:00:00.000Z' }),
        adminRecord(),
      ]),
    );
    await openAdmin();

    const [past, upcoming] = within(await screen.findByRole('table', { name: 'Reservas' }))
      .getAllByRole('row')
      .slice(1);

    expect(past).toHaveTextContent('Realizada');
    expect(past).not.toHaveTextContent('Confirmada');
    expect(upcoming).toHaveTextContent('Confirmada');
  });

  it('lists the completed bookings of the whole history up to today', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    const { user } = await openAdmin();
    await screen.findByRole('table', { name: 'Reservas' });

    await chooseOption(user, 'Estado', 'Realizada');

    await waitFor(() =>
      expect(tracker.last()).toEqual({
        status: 'confirmed',
        to: '2026-11-26',
        page: '1',
        pageSize: '20',
      }),
    );
  });

  it('lists the confirmed bookings from today even with an earlier "Desde"', async () => {
    const tracker = trackQueries();
    server.use(adminBookingsHandler([adminRecord()], { onRequest: tracker.onRequest }));
    const { user } = await openAdmin('/admin?from=2026-11-01');
    await screen.findByRole('table', { name: 'Reservas' });

    await chooseOption(user, 'Estado', 'Confirmada');

    await waitFor(() =>
      expect(tracker.last()).toEqual({
        from: '2026-11-26',
        status: 'confirmed',
        page: '1',
        pageSize: '20',
      }),
    );
  });
});

describe('List readability', () => {
  it('summarizes long notes and shows them in full on demand', async () => {
    server.use(adminBookingsHandler([{ ...maintenanceBlock(), notes: 'a'.repeat(300) }]));
    const { user } = await openAdmin();
    const table = await screen.findByRole('table', { name: 'Reservas' });

    await user.click(within(table).getByRole('button', { name: 'Ver más' }));

    expect(within(table).getByRole('button', { name: 'Ver menos' })).toBeInTheDocument();
  });

  it('does not offer "Ver más" for short notes', async () => {
    server.use(adminBookingsHandler([maintenanceBlock()]));
    await openAdmin();
    const table = await screen.findByRole('table', { name: 'Reservas' });

    expect(within(table).queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });
});
