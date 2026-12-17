import { describe, expect, it, vi } from 'vitest';
import { parseDatabaseUrl, setupDatabase } from './setup-db.js';

function dependencies(databaseExists: boolean) {
  return {
    databaseExists: vi.fn().mockResolvedValue(databaseExists),
    createDatabase: vi.fn().mockResolvedValue(undefined),
    applyMigrations: vi.fn().mockResolvedValue(undefined),
    logError: vi.fn()
  };
}

describe('database URL parsing', () => {
  it('accepts PostgreSQL URL schemes and decodes the database name', () => {
    expect(parseDatabaseUrl('postgresql://user:pass@localhost/events%20app')).toMatchObject({
      target: expect.objectContaining({ protocol: 'postgresql:' }),
      databaseName: 'events app'
    });
    expect(parseDatabaseUrl('postgres://localhost/events').databaseName).toBe('events');
  });

  it.each(['not a URL', 'https://localhost/events', 'postgres://localhost/'])('rejects invalid database URLs: %s', databaseUrl => {
    expect(() => parseDatabaseUrl(databaseUrl)).toThrow(/DATABASE_URL/);
  });
});

describe('database setup', () => {
  it('uses the existing database and applies migrations', async () => {
    const deps = dependencies(true);
    expect(await setupDatabase(deps)).toBe(true);
    expect(deps.createDatabase).not.toHaveBeenCalled();
    expect(deps.applyMigrations).toHaveBeenCalledOnce();
  });

  it('creates a missing database before applying migrations', async () => {
    const deps = dependencies(false);
    expect(await setupDatabase(deps)).toBe(true);
    expect(deps.createDatabase).toHaveBeenCalledOnce();
    expect(deps.applyMigrations).toHaveBeenCalledOnce();
  });

  it('treats a concurrent database creation as success', async () => {
    const deps = dependencies(false);
    deps.createDatabase.mockRejectedValueOnce(Object.assign(new Error('already exists'), { code: '42P04' }));
    expect(await setupDatabase(deps)).toBe(true);
    expect(deps.applyMigrations).toHaveBeenCalledOnce();
  });

  it('stops and reports a database inspection or creation failure', async () => {
    const deps = dependencies(false);
    deps.createDatabase.mockRejectedValueOnce(new Error('permission denied'));
    expect(await setupDatabase(deps)).toBe(false);
    expect(deps.applyMigrations).not.toHaveBeenCalled();
    expect(deps.logError).toHaveBeenCalledWith('Unable to create or inspect the application database.');
  });

  it('reports migration failure after database setup', async () => {
    const deps = dependencies(true);
    deps.applyMigrations.mockRejectedValueOnce(new Error('migration failed'));
    expect(await setupDatabase(deps)).toBe(false);
    expect(deps.logError).toHaveBeenCalledWith('Unable to apply the event database migration.');
  });
});
