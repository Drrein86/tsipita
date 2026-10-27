export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://tsipita:tsipita@127.0.0.1:54329/tsipita_test";

/** Tests wipe tables. Refuse anything that isn't clearly a throwaway test database. */
export function assertTestDatabase(url: string | undefined): string {
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) {
    throw new Error(`Refusing to run tests against database "${name}": its name must end with _test`);
  }
  return url;
}
