import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser, PG_ERROR } from '../fixtures.js';

const MISSING_COMPANY_ID = '00000000-0000-4000-8000-000000000000';

describe('users', () => {
  const getDb = useTestDatabase();

  it('rejects an unknown role', async () => {
    await expect(
      sql`insert into users (role, name, email) values ('owner', 'Ana', 'ana@acme.com')`.execute(
        getDb(),
      ),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'users_role_check' });
  });

  it.each(['name', 'email'])('requires a user %s', async (column) => {
    const values = { name: 'Admin', email: 'admin@fontanella.com', [column]: null };

    await expect(
      sql`insert into users (role, name, email) values ('admin', ${values.name}, ${values.email})`.execute(
        getDb(),
      ),
    ).rejects.toMatchObject({ code: PG_ERROR.notNull, column });
  });

  it('rejects a client without a company', async () => {
    await expect(insertUser(getDb(), { role: 'client', company_id: null })).rejects.toMatchObject({
      code: PG_ERROR.check,
      constraint: 'users_role_company_check',
    });
  });

  it('rejects an admin that belongs to a company', async () => {
    const company = await insertCompany(getDb());

    await expect(
      insertUser(getDb(), { role: 'admin', company_id: company.id }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'users_role_company_check' });
  });

  it('rejects a client whose company does not exist', async () => {
    await expect(
      insertUser(getDb(), { role: 'client', company_id: MISSING_COMPANY_ID }),
    ).rejects.toMatchObject({ code: PG_ERROR.foreignKey, constraint: 'users_company_id_fkey' });
  });

  it('stores a client with a company and an admin without one', async () => {
    const company = await insertCompany(getDb());

    const client = await insertUser(getDb(), {
      role: 'client',
      company_id: company.id,
      email: 'ana@acme.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      email: 'admin@fontanella.com',
    });

    expect(client.company_id).toBe(company.id);
    expect(admin.company_id).toBeNull();
  });

  it('rejects a repeated email regardless of case', async () => {
    const company = await insertCompany(getDb());
    await insertUser(getDb(), { role: 'client', company_id: company.id, email: 'ana@acme.com' });

    await expect(
      insertUser(getDb(), { role: 'client', company_id: company.id, email: 'Ana@Acme.com' }),
    ).rejects.toMatchObject({ code: PG_ERROR.unique, constraint: 'users_email_key' });
  });
});
