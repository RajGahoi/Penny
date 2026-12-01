import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

// L5 chaos: a second writer holds SQLite's write lock. The API must fail fast with a controlled
// SQLITE_BUSY instead of hanging forever, and recover on the next write after the lock is released.
describe("database write lock", () => {
  it("fails a write while another connection holds the lock, then recovers", async () => {
    const { getDb } = await import("@/server/db");
    const main = getDb();
    const other = new Database(main.name);
    main.pragma("busy_timeout = 150");

    try {
      other.exec("BEGIN EXCLUSIVE");
      let failure: unknown;
      try {
        main
          .prepare(
            "INSERT INTO access_attempts(username,failures,blocked_until) VALUES ('lock-test',1,0)",
          )
          .run();
      } catch (error) {
        failure = error;
      }
      expect(failure, "a locked database must throw instead of blocking").toBeTruthy();
      expect(String((failure as { code?: string }).code)).toMatch(/SQLITE_BUSY|SQLITE_LOCKED/);

      // The failure did not leave a half-written row behind.
      expect(
        main.prepare("SELECT COUNT(*) AS n FROM access_attempts WHERE username='lock-test'").get(),
      ).toEqual({ n: 0 });
    } finally {
      other.exec("ROLLBACK");
      other.close();
      main.pragma("busy_timeout = 5000");
    }

    const released = main
      .prepare(
        "INSERT INTO access_attempts(username,failures,blocked_until) VALUES ('lock-test',1,0)",
      )
      .run();
    expect(released.changes).toBe(1);
    main.prepare("DELETE FROM access_attempts WHERE username='lock-test'").run();
  });
});
