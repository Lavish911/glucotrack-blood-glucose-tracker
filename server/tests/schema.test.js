const fs = require('fs');
const path = require('path');
const { Prisma, ReadingSlot } = require('@prisma/client');

describe('Prisma Database Schema & Initial Migration', () => {
  const { models, enums } = Prisma.dmmf.datamodel;
  const userModel = models.find((m) => m.name === 'User');
  const readingModel = models.find((m) => m.name === 'Reading');
  const slotEnum = enums.find((e) => e.name === 'ReadingSlot');

  describe('ReadingSlot enum', () => {
    it('defines exactly the four daily reading slots', () => {
      const expectedSlots = ['MORNING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'];

      expect(slotEnum).toBeDefined();
      expect(slotEnum.dbName).toBe('reading_slot');
      expect(slotEnum.values.map((v) => v.name)).toEqual(expectedSlots);
      expect(Object.keys(ReadingSlot)).toEqual(expectedSlots);
    });
  });

  describe('User model', () => {
    it('contains only the expected fields with correct types and constraints', () => {
      expect(userModel).toBeDefined();
      expect(userModel.dbName).toBe('users');
      expect(userModel.fields.map((f) => f.name)).toEqual([
        'id',
        'name',
        'email',
        'password',
        'createdAt',
        'updatedAt',
        'readings',
      ]);

      const byName = Object.fromEntries(userModel.fields.map((f) => [f.name, f]));

      expect(byName.id).toEqual(
        expect.objectContaining({
          isId: true,
          isRequired: true,
          type: 'String',
          nativeType: ['Uuid', []],
          default: expect.objectContaining({ name: 'uuid' }),
        })
      );
      expect(byName.name).toEqual(expect.objectContaining({ isRequired: true, type: 'String' }));
      expect(byName.email).toEqual(
        expect.objectContaining({ isRequired: true, isUnique: true, type: 'String' })
      );
      expect(byName.password).toEqual(expect.objectContaining({ isRequired: true, type: 'String' }));
      expect(byName.createdAt).toEqual(
        expect.objectContaining({
          isRequired: true,
          type: 'DateTime',
          default: expect.objectContaining({ name: 'now' }),
        })
      );
      expect(byName.updatedAt).toEqual(
        expect.objectContaining({ isRequired: true, type: 'DateTime', isUpdatedAt: true })
      );
      expect(byName.readings).toEqual(
        expect.objectContaining({ kind: 'object', isList: true, type: 'Reading' })
      );
    });
  });

  describe('Reading model', () => {
    it('contains expected fields, PostgreSQL @db.Date, enum slot, and unique/cascade rules', () => {
      expect(readingModel).toBeDefined();
      expect(readingModel.dbName).toBe('readings');
      expect(readingModel.fields.map((f) => f.name)).toEqual([
        'id',
        'userId',
        'date',
        'slot',
        'glucoseLevel',
        'createdAt',
        'updatedAt',
        'user',
      ]);

      const byName = Object.fromEntries(readingModel.fields.map((f) => [f.name, f]));

      expect(byName.id).toEqual(
        expect.objectContaining({
          isId: true,
          isRequired: true,
          type: 'String',
          nativeType: ['Uuid', []],
        })
      );
      expect(byName.userId).toEqual(
        expect.objectContaining({
          isRequired: true,
          type: 'String',
          nativeType: ['Uuid', []],
        })
      );
      expect(byName.date).toEqual(
        expect.objectContaining({
          isRequired: true,
          type: 'DateTime',
          nativeType: ['Date', []],
        })
      );
      expect(byName.slot).toEqual(
        expect.objectContaining({
          kind: 'enum',
          isRequired: true,
          type: 'ReadingSlot',
        })
      );
      expect(byName.glucoseLevel).toEqual(
        expect.objectContaining({ isRequired: true, type: 'Int' })
      );
      expect(byName.user).toEqual(
        expect.objectContaining({
          kind: 'object',
          type: 'User',
          relationFromFields: ['userId'],
          relationToFields: ['id'],
          relationOnDelete: 'Cascade',
        })
      );
      expect(readingModel.uniqueFields).toContainEqual(['userId', 'date', 'slot']);
    });
  });

  describe('Schema index and initial migration artifact', () => {
    it('declares userId/date index in schema.prisma and includes initial migration SQL', () => {
      const schemaText = fs.readFileSync(
        path.resolve(__dirname, '../prisma/schema.prisma'),
        'utf8'
      );
      expect(schemaText).toContain('@@index([userId, date])');
      expect(schemaText).toContain('@@unique([userId, date, slot])');

      const migrationsDir = path.resolve(__dirname, '../prisma/migrations');
      const migrationFolders = fs
        .readdirSync(migrationsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

      expect(migrationFolders.length).toBeGreaterThanOrEqual(1);

      const initFolder = migrationFolders.find((name) => name.endsWith('_init'));
      expect(initFolder).toBeDefined();

      const sql = fs.readFileSync(path.join(migrationsDir, initFolder, 'migration.sql'), 'utf8');
      expect(sql).toContain('CREATE TYPE "reading_slot" AS ENUM (\'MORNING\', \'AFTER_BREAKFAST\', \'AFTER_LUNCH\', \'AFTER_DINNER\')');
      expect(sql).toContain('CREATE TABLE "users"');
      expect(sql).toContain('CREATE TABLE "readings"');
      expect(sql).toContain('CREATE UNIQUE INDEX "users_email_key"');
      expect(sql).toContain('CREATE INDEX "readings_user_id_date_idx"');
      expect(sql).toContain('CREATE UNIQUE INDEX "readings_user_id_date_slot_key"');
      expect(sql).toContain('ON DELETE CASCADE');
    });
  });
});
