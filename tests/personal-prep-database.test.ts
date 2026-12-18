import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { reusableLinkFixture } from "./fixtures/reusable-link-database";
import { owner, other } from "./fixtures/review-database";
import { emptyPersonalPrep, applyPersonalPrep } from "../lib/personal-prep";
import { overviewTrip } from "./fixtures/trip-overview";

it("isolates personal state between owner, editor, viewer and trips; rejects stale writes, drafts, revoked and anonymous access", async () => {
  const f = await reusableLinkFixture(true, false);
  const { db, trip, foreign, draft, act, third } = f;
  try {
    await db.exec("reset role");
    const before = (
      await db.query(
        "select (select count(*) from prep_tasks) tasks,(select count(*) from packing_items) packing",
      )
    ).rows;
    await db.exec(
      readFileSync("supabase/migrations/026_personal_smart_prep.sql", "utf8"),
    );
    expect(
      (
        await db.query(
          "select (select count(*) from prep_tasks) tasks,(select count(*) from packing_items) packing",
        )
      ).rows,
    ).toEqual(before);
    await db.query(
      "insert into trip_members(trip_id,user_id,role) values($1,$2,'viewer')",
      [trip, third],
    );
    await act();
    const personal = applyPersonalPrep(
      emptyPersonalPrep(),
      { op: "initialize" },
      overviewTrip,
    );
    const save = (target: string, revision: number, state = personal) =>
      db.query<{ snapshot: { revision: number } }>(
        "select save_personal_trip_prep($1,$2,$3::jsonb) snapshot",
        [target, revision, JSON.stringify(state)],
      );
    expect((await save(trip, -1)).rows[0].snapshot.revision).toBe(0);
    await expect(save(trip, -1)).rejects.toThrow(/changed/);
    expect((await save(trip, 0)).rows[0].snapshot.revision).toBe(1);
    await expect(save(trip, 0)).rejects.toThrow(/changed/);
    await expect(save(draft, -1)).rejects.toThrow(/unavailable/);
    await save(foreign, -1, emptyPersonalPrep());
    await act(other);
    expect((await db.query("select * from personal_trip_prep")).rows).toEqual(
      [],
    );
    await save(trip, -1, emptyPersonalPrep());
    await expect(save(foreign, -1)).rejects.toThrow(/unavailable/);
    await expect(
      db.query(
        "insert into personal_trip_prep(trip_id,user_id,state) values($1,$2,$3::jsonb)",
        [trip, owner, JSON.stringify(personal)],
      ),
    ).rejects.toThrow();
    await act(third);
    await save(trip, -1, emptyPersonalPrep()); // A viewer can edit their own private list.
    expect(
      (
        await db.query<{ user_id: string }>(
          "select user_id from personal_trip_prep",
        )
      ).rows,
    ).toEqual([{ user_id: third }]);
    await db.exec("reset role");
    await db.query(
      "update trip_members set revoked_at=now() where trip_id=$1 and user_id=$2",
      [trip, other],
    );
    await act(other);
    expect((await db.query("select * from personal_trip_prep")).rows).toEqual(
      [],
    );
    await expect(save(trip, 0)).rejects.toThrow(/unavailable/);
    await db.exec("reset role;set role anon");
    await expect(save(trip, 1)).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from personal_trip_prep")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.close();
  }
}, 30000);
