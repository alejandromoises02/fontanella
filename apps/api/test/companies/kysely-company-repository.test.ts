import { describe, expect, it } from 'vitest';
import { CompanyInactiveError } from '../../src/modules/bookings/domain/booking-errors.js';
import { KyselyBookingRepository } from '../../src/modules/bookings/infrastructure/kysely-booking-repository.js';
import {
  CompanyNameTakenError,
  CompanyNotFoundError,
} from '../../src/modules/companies/company-errors.js';
import { KyselyCompanyRepository } from '../../src/modules/companies/kysely-company-repository.js';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
} from '../fixtures.js';

const NOW = new Date('2026-12-01T10:30:00-03:00');
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('KyselyCompanyRepository', () => {
  const getDb = useTestDatabase();

  async function seed() {
    const facility = await insertFacility(getDb());
    const focus = await insertRoom(getDb(), { facility_id: facility.id, name: 'Focus' });
    const acme = await insertCompany(getDb(), { name: 'Acme' });
    const client = await insertUser(getDb(), { role: 'client', company_id: acme.id });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    const book = (date: string, start: string, end: string, extra = {}) =>
      insertBooking(getDb(), {
        room_id: focus.id,
        company_id: acme.id,
        created_by_user_id: client.id,
        starts_at: at(date, start),
        ends_at: at(date, end),
        ...extra,
      });
    return {
      repository: new KyselyCompanyRepository(getDb()),
      bookings: new KyselyBookingRepository(getDb()),
      focus,
      acme,
      client,
      admin,
      book,
    };
  }

  describe('listActive', () => {
    it('returns active companies ordered by name', async () => {
      const { repository, acme } = await seed();
      const zeta = await insertCompany(getDb(), { name: 'Zeta' });
      const beta = await insertCompany(getDb(), { name: 'Beta' });
      await insertCompany(getDb(), { name: 'Gone', deleted_at: NOW });

      const companies = await repository.listActive();

      expect(companies).toEqual([
        { id: acme.id, name: 'Acme', createdAt: acme.created_at },
        { id: beta.id, name: 'Beta', createdAt: beta.created_at },
        { id: zeta.id, name: 'Zeta', createdAt: zeta.created_at },
      ]);
    });
  });

  describe('create', () => {
    it('creates the company with a demo client user', async () => {
      const { repository } = await seed();

      const company = await repository.create('Nimbus Labs');
      const users = await getDb()
        .selectFrom('users')
        .select(['role', 'name', 'email'])
        .where('company_id', '=', company.id)
        .execute();

      expect(company).toMatchObject({ name: 'Nimbus Labs', createdAt: expect.any(Date) });
      expect(users).toEqual([
        { role: 'client', name: 'Nimbus Labs', email: `demo+${company.id}@fontanella.local` },
      ]);
    });

    it('rejects a name used by an active company without creating a user', async () => {
      const { repository } = await seed();

      await expect(repository.create('ACME')).rejects.toBeInstanceOf(CompanyNameTakenError);
      expect(
        await getDb().selectFrom('users').select('id').where('name', '=', 'ACME').execute(),
      ).toEqual([]);
    });

    it('accepts the name of a deleted company', async () => {
      const { repository } = await seed();
      await insertCompany(getDb(), { name: 'Gone', deleted_at: NOW });

      await expect(repository.create('Gone')).resolves.toMatchObject({ name: 'Gone' });
    });
  });

  describe('deletionPreview', () => {
    it('lists confirmed bookings that did not start yet, ordered by start', async () => {
      const { repository, acme, focus, client, book } = await seed();
      const later = await book('2026-12-03', '10:00', '11:00');
      const sooner = await book('2026-12-02', '10:00', '11:00');
      await book('2026-12-04', '10:00', '11:00', {
        status: 'cancelled',
        cancelled_at: NOW,
        cancelled_by_user_id: client.id,
      });
      await book('2026-12-01', '10:00', '11:00');
      await book('2026-11-30', '10:00', '11:00');

      const preview = await repository.deletionPreview(acme.id, NOW);

      expect(preview).toEqual({
        company: { id: acme.id, name: 'Acme' },
        count: 2,
        bookings: [
          {
            id: sooner.id,
            room: { id: focus.id, name: 'Focus' },
            startsAt: sooner.starts_at,
            endsAt: sooner.ends_at,
          },
          {
            id: later.id,
            room: { id: focus.id, name: 'Focus' },
            startsAt: later.starts_at,
            endsAt: later.ends_at,
          },
        ],
      });
    });

    it.each([
      ['a missing company', MISSING_ID],
      ['a deleted company', 'deleted'],
    ])('rejects %s', async (_label, id) => {
      const { repository } = await seed();
      const gone = await insertCompany(getDb(), { name: 'Gone', deleted_at: NOW });

      await expect(
        repository.deletionPreview(id === 'deleted' ? gone.id : id, NOW),
      ).rejects.toBeInstanceOf(CompanyNotFoundError);
    });
  });

  describe('delete', () => {
    it('cancels future bookings and keeps past and ongoing ones', async () => {
      const { repository, acme, admin, book } = await seed();
      const future = await book('2026-12-02', '10:00', '11:00');
      const ongoing = await book('2026-12-01', '10:00', '11:00');
      const past = await book('2026-11-30', '10:00', '11:00');

      const deleted = await repository.delete(acme.id, admin.id, NOW);
      const rows = await getDb()
        .selectFrom('bookings')
        .select(['id', 'status', 'cancelled_at', 'cancelled_by_user_id', 'cancellation_reason'])
        .where('company_id', '=', acme.id)
        .execute();
      const company = await getDb()
        .selectFrom('companies')
        .select('deleted_at')
        .where('id', '=', acme.id)
        .executeTakeFirstOrThrow();

      expect(deleted).toEqual({ id: acme.id, name: 'Acme', deletedAt: NOW, cancelledBookings: 1 });
      expect(company.deleted_at).toEqual(NOW);
      expect(rows.find((row) => row.id === future.id)).toEqual({
        id: future.id,
        status: 'cancelled',
        cancelled_at: NOW,
        cancelled_by_user_id: admin.id,
        cancellation_reason: 'Baja del cliente',
      });
      expect(rows.find((row) => row.id === ongoing.id)?.status).toBe('confirmed');
      expect(rows.find((row) => row.id === past.id)?.status).toBe('confirmed');
    });

    it.each([
      ['a missing company', MISSING_ID],
      ['an already deleted company', 'deleted'],
    ])('rejects %s', async (_label, id) => {
      const { repository, admin } = await seed();
      const gone = await insertCompany(getDb(), { name: 'Gone', deleted_at: NOW });

      await expect(
        repository.delete(id === 'deleted' ? gone.id : id, admin.id, NOW),
      ).rejects.toBeInstanceOf(CompanyNotFoundError);
    });

    it('cancels a booking created after the preview', async () => {
      const { repository, bookings, acme, client, focus, admin, book } = await seed();
      await book('2026-12-02', '10:00', '11:00');
      const preview = await repository.deletionPreview(acme.id, NOW);
      await bookings.create({
        roomId: focus.id,
        companyId: acme.id,
        createdByUserId: client.id,
        startsAt: at('2026-12-03', '10:00'),
        endsAt: at('2026-12-03', '11:00'),
      });

      const deleted = await repository.delete(acme.id, admin.id, NOW);

      expect(preview.count).toBe(1);
      expect(deleted.cancelledBookings).toBe(2);
    });

    it('leaves no future confirmed booking when bookings race the deletion', async () => {
      const { repository, bookings, acme, client, focus, admin } = await seed();

      const results = await Promise.allSettled([
        ...Array.from({ length: 8 }, (_, index) =>
          bookings.create({
            roomId: focus.id,
            companyId: acme.id,
            createdByUserId: client.id,
            startsAt: at('2026-12-02', `${String(10 + index).padStart(2, '0')}:00`),
            endsAt: at('2026-12-02', `${String(10 + index).padStart(2, '0')}:30`),
          }),
        ),
        repository.delete(acme.id, admin.id, NOW),
      ]);
      const confirmed = await getDb()
        .selectFrom('bookings')
        .select('id')
        .where('company_id', '=', acme.id)
        .where('status', '=', 'confirmed')
        .where('starts_at', '>', NOW)
        .execute();

      expect(results.at(-1)?.status).toBe('fulfilled');
      expect(
        results
          .slice(0, -1)
          .every(
            (result) =>
              result.status === 'fulfilled' || result.reason instanceof CompanyInactiveError,
          ),
      ).toBe(true);
      expect(confirmed).toEqual([]);
    });
  });
});
