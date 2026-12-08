import { prisma, DbClient } from "../config/prisma";

export class SequenceService {
  /**
   * Atomically allocates the next integer sequence for (tenantId, prefix, periodKey)
   * using PostgreSQL INSERT ... ON CONFLICT DO UPDATE RETURNING.
   */
  public static async nextSequence(
    tenantId: string,
    prefix: string,
    periodKey = "",
    db: DbClient = prisma
  ): Promise<number> {
    const cleanPrefix = prefix.toUpperCase().trim();
    const cleanPeriod = periodKey.trim();

    const rows = await db.$queryRaw<Array<{ last_seq: number }>>`
      INSERT INTO document_sequences (id, tenant_id, prefix, period_key, last_seq, updated_at)
      VALUES (gen_random_uuid(), ${tenantId}::uuid, ${cleanPrefix}, ${cleanPeriod}, 1, NOW())
      ON CONFLICT (tenant_id, prefix, period_key)
      DO UPDATE SET last_seq = document_sequences.last_seq + 1, updated_at = NOW()
      RETURNING last_seq;
    `;

    return Number(rows[0]?.last_seq || 1);
  }

  /**
   * Ensures stored sequence is at least `minValue` (used when an explicit document number is imported).
   */
  public static async bumpSequenceFloor(
    tenantId: string,
    prefix: string,
    periodKey: string,
    minValue: number,
    db: DbClient = prisma
  ): Promise<void> {
    if (!Number.isFinite(minValue) || minValue <= 0) return;
    const cleanPrefix = prefix.toUpperCase().trim();
    const cleanPeriod = periodKey.trim();

    await db.$executeRaw`
      INSERT INTO document_sequences (id, tenant_id, prefix, period_key, last_seq, updated_at)
      VALUES (gen_random_uuid(), ${tenantId}::uuid, ${cleanPrefix}, ${cleanPeriod}, ${Math.floor(minValue)}, NOW())
      ON CONFLICT (tenant_id, prefix, period_key)
      DO UPDATE SET last_seq = GREATEST(document_sequences.last_seq, ${Math.floor(minValue)}), updated_at = NOW();
    `;
  }

  public static async nextVoucherNumber(
    tenantId: string,
    prefix: string,
    db: DbClient = prisma
  ): Promise<string> {
    const cleanPrefix = prefix.toUpperCase().trim();
    const periodKey = new Date().toISOString().slice(2, 7).replace("-", ""); // YYMM
    const seq = await this.nextSequence(tenantId, cleanPrefix, periodKey, db);
    return `${cleanPrefix}-${periodKey}-${String(seq).padStart(4, "0")}`;
  }

  public static async nextDocumentCode(
    tenantId: string,
    prefix: string,
    padLength = 3,
    separator = "-",
    db: DbClient = prisma
  ): Promise<string> {
    const seq = await this.nextSequence(tenantId, prefix, "", db);
    return `${prefix}${separator}${String(seq).padStart(padLength, "0")}`;
  }
}
