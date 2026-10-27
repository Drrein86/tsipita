import { Prisma } from "@prisma/client";

/**
 * A JS date as the value Prisma stores in a `DateTime` column (`timestamp(3)`,
 * UTC, no zone). Raw queries must compare through this: a bare Date parameter
 * arrives as timestamptz and SQL now() follows the session time zone, so both
 * are off by hours whenever the database isn't running in UTC.
 */
export function utc(date: Date): Prisma.Sql {
  return Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
}
