import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { CompanyInactiveError } from '../../../src/modules/bookings/domain/booking-errors.js';
import { KyselyBookingRepository } from '../../../src/modules/bookings/infrastructure/kysely-booking-repository.js';
import type { Database } from '../../../src/shared/database/schema.js';
import { useTestDatabase } from '../../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../../fixtures.js';

const NOW = new Date('2026-11-30T09:00:00-03:00');

function at(time: string) {
  return new Date(`2026-12-01T${time}:00-03:00`);
}

async function deleteCompany(db: Kysely<Database>, companyId: string, adminId: string) {
  await db
    .updateTable('companies')
    .set({ deleted_at: NOW })
    .where('id', '=', companyId)
    .where('deleted_at', 'is', null)
    .execute();
  await db
    .updateTable('bookings')
    .set({
      status: 'cancelled',
      cancelled_at: NOW,
      cancelled_by_user_id: adminId,
      cancellation_reason: 'Baja del cliente',
    })
    .where('company_id', '=', companyId)
    .where('status', '=', 'confirmed')
    .where('starts_at', '>', NOW)
    .execute();
}

function deferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('KyselyBookingRepository with inactive companies', () => {
  const getDb = useTestDatabase();

  async function seed() {
    const facility = await insertFacility(getDb());
    const room = await insertRoom(getDb(), { facility_id: facility.id });
    const company = await insertCompany(getDb());
    const client = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      email: 'admin@example.com',
    });
    const newBooking = (start: string, end: string) => ({
      roomId: room.id,
      companyId: company.id,
      createdByUserId: client.id,
      startsAt: at(start),
      endsAt: at(end),
    });
    return {
      repository: new KyselyBookingRepository(getDb()),
      newBooking,
      company,
      admin,
    };
  }

  function confirmedOf(companyId: string) {
    return getDb()
      .selectFrom('bookings')
      .select('id')
      .where('company_id', '=', companyId)
      .where('status', '=', 'confirmed')
      .execute();
  }

  it('rejects a booking of a company that was deleted', async () => {
    const { repository, newBooking, company, admin } = await seed();
    await deleteCompany(getDb(), company.id, admin.id);

    await expect(repository.create(newBooking('10:00', '11:00'))).rejects.toBeInstanceOf(
      CompanyInactiveError,
    );
    expect(
      await getDb()
        .selectFrom('bookings')
        .select('id')
        .where('company_id', '=', company.id)
        .execute(),
    ).toEqual([]);
  });

  it('makes a deletion wait for an uncommitted booking and then cancels it', async () => {
    const { newBooking, company, admin } = await seed();
    const inserted = deferred();
    const release = deferred();

    const booking = getDb()
      .transaction()
      .execute(async (trx) => {
        await new KyselyBookingRepository(trx).create(newBooking('10:00', '11:00'));
        inserted.resolve();
        await release.promise;
      });
    await inserted.promise;

    let deletionSettled = false;
    const deletion = getDb()
      .transaction()
      .execute((trx) => deleteCompany(trx, company.id, admin.id))
      .finally(() => {
        deletionSettled = true;
      });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const waitedForBooking = !deletionSettled;

    release.resolve();
    await booking;
    await deletion;

    expect(waitedForBooking).toBe(true);
    expect(await confirmedOf(company.id)).toEqual([]);
  });

  it('makes a booking wait for an uncommitted deletion and then rejects it', async () => {
    const { repository, newBooking, company, admin } = await seed();
    const deleted = deferred();
    const release = deferred();

    const deletion = getDb()
      .transaction()
      .execute(async (trx) => {
        await deleteCompany(trx, company.id, admin.id);
        deleted.resolve();
        await release.promise;
      });
    await deleted.promise;

    let bookingSettled = false;
    const booking = repository.create(newBooking('10:00', '11:00')).finally(() => {
      bookingSettled = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const waitedForDeletion = !bookingSettled;

    release.resolve();
    await deletion;

    await expect(booking).rejects.toBeInstanceOf(CompanyInactiveError);
    expect(waitedForDeletion).toBe(true);
    expect(await confirmedOf(company.id)).toEqual([]);
  });

  it('lets bookings of the same company run without waiting for each other', async () => {
    const { repository, newBooking, company } = await seed();
    const inserted = deferred();
    const release = deferred();

    const first = getDb()
      .transaction()
      .execute(async (trx) => {
        await new KyselyBookingRepository(trx).create(newBooking('10:00', '11:00'));
        inserted.resolve();
        await release.promise;
      });
    await inserted.promise;

    await expect(repository.create(newBooking('12:00', '13:00'))).resolves.toMatchObject({
      status: 'confirmed',
    });

    release.resolve();
    await first;
    expect(await confirmedOf(company.id)).toHaveLength(2);
  });
});
