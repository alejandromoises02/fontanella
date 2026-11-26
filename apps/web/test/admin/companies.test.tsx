import type { CompanyResponse } from '@fontanella/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPANY, companies, companiesHandler } from '../admin-fixtures';
import { ROOM } from '../booking-fixtures';
import { adminUser, apiErrorBody, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

async function openCompanies() {
  const rendered = renderApp('/admin/companies');
  const list = await screen.findByRole('list', { name: 'Empresas' });
  return { ...rendered, list };
}

function companyItem(list: HTMLElement, name: string) {
  const item = within(list)
    .getAllByRole('listitem')
    .find((element) => element.textContent?.includes(name));
  if (!item) {
    throw new Error(`Missing company ${name}`);
  }
  return item;
}

function previewHandler(
  bookings: { roomId: string; roomName: string; startsAt: string; endsAt: string }[],
) {
  return http.get(`/api/v1/admin/companies/${COMPANY.driftwood.id}/deletion-preview`, () =>
    HttpResponse.json({
      company: COMPANY.driftwood,
      count: bookings.length,
      bookings: bookings.map((booking, index) => ({
        id: `a0000000-0000-4000-8000-00000000000${index}`,
        room: { id: booking.roomId, name: booking.roomName },
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      })),
    }),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser), companiesHandler());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Companies list', () => {
  it('shows the active companies with their creation date', async () => {
    const { list } = await openCompanies();
    const items = within(list).getAllByRole('listitem');

    expect(items[0]).toHaveTextContent('Atlas Consulting');
    expect(items[0]).toHaveTextContent('Alta: 2 sep 2026');
    expect(items[1]).toHaveTextContent('Brightline Studio');
  });
});

describe('Create a company', () => {
  it('creates the company, empties the field and lists it', async () => {
    let list: CompanyResponse[] = [...companies];
    let body: unknown;
    server.use(
      companiesHandler(() => list),
      http.post('/api/v1/admin/companies', async ({ request }) => {
        body = await request.json();
        const created = {
          id: '70000000-0000-4000-8000-000000000009',
          name: 'Nimbus Labs',
          createdAt: '2026-11-26T15:00:00.000Z',
        };
        list = [...list, created];
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    const { user } = await openCompanies();
    const field = screen.getByRole('textbox', { name: 'Nueva empresa' });

    await user.type(field, 'Nimbus Labs');
    await user.click(screen.getByRole('button', { name: 'Dar de alta' }));

    expect(await screen.findByText('Empresa dada de alta')).toBeInTheDocument();
    expect(body).toEqual({ name: 'Nimbus Labs' });
    expect(field).toHaveValue('');
    await waitFor(() =>
      expect(screen.getByRole('list', { name: 'Empresas' })).toHaveTextContent('Nimbus Labs'),
    );
  });

  it('keeps the name when it is already taken', async () => {
    server.use(
      http.post('/api/v1/admin/companies', () =>
        HttpResponse.json(apiErrorBody('COMPANY_NAME_TAKEN'), { status: 409 }),
      ),
    );
    const { user } = await openCompanies();
    const field = screen.getByRole('textbox', { name: 'Nueva empresa' });

    await user.type(field, 'atlas consulting');
    await user.click(screen.getByRole('button', { name: 'Dar de alta' }));

    expect(await screen.findByText('Ya existe una empresa con ese nombre.')).toBeInTheDocument();
    expect(field).toHaveValue('atlas consulting');
  });

  it('asks for the name and sends nothing when it is empty', async () => {
    let posts = 0;
    server.use(
      http.post('/api/v1/admin/companies', () => {
        posts += 1;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user } = await openCompanies();

    await user.click(screen.getByRole('button', { name: 'Dar de alta' }));

    expect(await screen.findByText('Indique el nombre de la empresa.')).toBeInTheDocument();
    expect(posts).toBe(0);
  });
});

describe('Delete a company with a preview', () => {
  it('shows the future bookings, deletes the company and reports the cancellations', async () => {
    let deleted = false;
    let deletes = 0;
    server.use(
      companiesHandler(() =>
        deleted ? companies.filter((item) => item.id !== COMPANY.driftwood.id) : companies,
      ),
      previewHandler([
        {
          roomId: ROOM.lighthouse,
          roomName: 'Lighthouse',
          startsAt: '2026-11-27T13:00:00.000Z',
          endsAt: '2026-11-27T14:00:00.000Z',
        },
        {
          roomId: ROOM.harbor,
          roomName: 'Harbor',
          startsAt: '2026-12-01T17:00:00.000Z',
          endsAt: '2026-12-01T18:30:00.000Z',
        },
        {
          roomId: ROOM.focus,
          roomName: 'Focus',
          startsAt: '2026-12-03T12:00:00.000Z',
          endsAt: '2026-12-03T13:00:00.000Z',
        },
      ]),
      http.delete(`/api/v1/admin/companies/${COMPANY.driftwood.id}`, () => {
        deletes += 1;
        deleted = true;
        return HttpResponse.json({
          id: COMPANY.driftwood.id,
          name: COMPANY.driftwood.name,
          deletedAt: '2026-11-26T15:00:00.000Z',
          cancelledBookings: 3,
        });
      }),
    );
    const { user, list } = await openCompanies();

    await user.click(
      within(companyItem(list, 'Driftwood Logistics')).getByRole('button', { name: 'Dar de baja' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'Dar de baja Driftwood Logistics' });
    expect(
      await within(dialog).findByText('Se cancelarán 3 reservas futuras.'),
    ).toBeInTheDocument();
    const affected = within(dialog).getAllByRole('listitem');
    expect(affected).toHaveLength(3);
    expect(affected[0]).toHaveTextContent('Lighthouse');
    expect(affected[0]).toHaveTextContent('vie 27/11');
    expect(affected[0]).toHaveTextContent('10:00 a 11:00');

    await user.click(within(dialog).getByRole('button', { name: 'Dar de baja' }));

    expect(await screen.findByText('Empresa dada de baja')).toBeInTheDocument();
    expect(screen.getByText('Se cancelaron 3 reservas.')).toBeInTheDocument();
    expect(deletes).toBe(1);
    await waitFor(() =>
      expect(screen.getByRole('list', { name: 'Empresas' })).not.toHaveTextContent(
        'Driftwood Logistics',
      ),
    );
  });

  it('says when the company has no future bookings', async () => {
    server.use(previewHandler([]));
    const { user, list } = await openCompanies();

    await user.click(
      within(companyItem(list, 'Driftwood Logistics')).getByRole('button', { name: 'Dar de baja' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'Dar de baja Driftwood Logistics' });
    expect(await within(dialog).findByText('No tiene reservas futuras.')).toBeInTheDocument();
  });

  it('goes back without deleting', async () => {
    let deletes = 0;
    server.use(
      previewHandler([]),
      http.delete(`/api/v1/admin/companies/${COMPANY.driftwood.id}`, () => {
        deletes += 1;
        return HttpResponse.json({});
      }),
    );
    const { user, list } = await openCompanies();

    await user.click(
      within(companyItem(list, 'Driftwood Logistics')).getByRole('button', { name: 'Dar de baja' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Dar de baja Driftwood Logistics' });
    await within(dialog).findByText('No tiene reservas futuras.');
    await user.click(within(dialog).getByRole('button', { name: 'Volver' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Dar de baja Driftwood Logistics' }),
      ).not.toBeInTheDocument(),
    );
    expect(deletes).toBe(0);
    expect(screen.getByRole('list', { name: 'Empresas' })).toHaveTextContent('Driftwood Logistics');
  });
});
