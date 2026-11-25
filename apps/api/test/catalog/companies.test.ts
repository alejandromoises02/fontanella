import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser, PG_ERROR } from '../fixtures.js';

describe('companies', () => {
  const getDb = useTestDatabase();

  it('requires a company name', async () => {
    await expect(
      sql`insert into companies (name) values (null)`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.notNull, column: 'name' });
  });

  it('stores a new company as active', async () => {
    const company = await insertCompany(getDb());

    expect(company.deleted_at).toBeNull();
  });

  it('rejects the name of an active company regardless of case', async () => {
    await insertCompany(getDb(), { name: 'Acme' });

    await expect(insertCompany(getDb(), { name: 'ACME' })).rejects.toMatchObject({
      code: PG_ERROR.unique,
      constraint: 'companies_active_name_key',
    });
  });

  it('allows reusing the name of a deleted company', async () => {
    await insertCompany(getDb(), { name: 'Acme', deleted_at: new Date() });

    const company = await insertCompany(getDb(), { name: 'Acme' });

    expect(company.deleted_at).toBeNull();
  });

  it('keeps the company and its users when it is deleted', async () => {
    const db = getDb();
    const company = await insertCompany(db);
    const user = await insertUser(db, { role: 'client', company_id: company.id });

    await db
      .updateTable('companies')
      .set({ deleted_at: new Date() })
      .where('id', '=', company.id)
      .execute();

    const storedCompany = await db
      .selectFrom('companies')
      .selectAll()
      .where('id', '=', company.id)
      .executeTakeFirstOrThrow();
    const storedUser = await db
      .selectFrom('users')
      .selectAll()
      .where('id', '=', user.id)
      .executeTakeFirst();

    expect(storedCompany.deleted_at).toBeInstanceOf(Date);
    expect(storedUser?.company_id).toBe(company.id);
  });
});
