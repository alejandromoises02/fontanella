import type { SessionUser } from '@fontanella/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';

export interface UserWithCompany extends SessionUser {
  companyActive: boolean;
}

function userWithCompanyQuery(db: Kysely<Database>) {
  return db
    .selectFrom('users')
    .leftJoin('companies', 'companies.id', 'users.company_id')
    .select([
      'users.id',
      'users.name',
      'users.role',
      'companies.id as companyId',
      'companies.name as companyName',
      'companies.deleted_at as companyDeletedAt',
    ]);
}

type UserRow = Awaited<ReturnType<ReturnType<typeof userWithCompanyQuery>['executeTakeFirst']>>;

function toUserWithCompany(row: NonNullable<UserRow>): UserWithCompany {
  const company =
    row.companyId && row.companyName ? { id: row.companyId, name: row.companyName } : null;
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    company,
    companyActive: row.role === 'admin' || row.companyDeletedAt === null,
  };
}

export async function findUserWithCompany(
  db: Kysely<Database>,
  userId: string,
): Promise<UserWithCompany | undefined> {
  const row = await userWithCompanyQuery(db).where('users.id', '=', userId).executeTakeFirst();
  return row ? toUserWithCompany(row) : undefined;
}

export async function findDemoUsers(db: Kysely<Database>): Promise<SessionUser[]> {
  const rows = await userWithCompanyQuery(db)
    .where((eb) => eb.or([eb('users.role', '=', 'admin'), eb('companies.deleted_at', 'is', null)]))
    .orderBy('users.role', 'desc')
    .orderBy('companies.name')
    .orderBy('users.name')
    .execute();
  return rows.map((row) => {
    const { companyActive: _companyActive, ...user } = toUserWithCompany(row);
    return user;
  });
}
