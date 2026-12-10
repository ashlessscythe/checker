import { describe, expect, it } from "vitest";
import { planAuthUserLinks } from "./link-auth-users-plan";

describe("planAuthUserLinks", () => {
  const auth = [
    { id: "a1", email: "one@x.com" },
    { id: "a2", email: "Two@x.com" },
    { id: "a3", email: "three@x.com" },
  ];

  it("links unique matches case-insensitively and counts missing", () => {
    const plan = planAuthUserLinks(
      [
        { id: "u1", email: "ONE@x.com" },
        { id: "u9", email: "nobody@x.com" },
      ],
      auth
    );
    expect(plan.toLink).toEqual([{ appUserId: "u1", authUserId: "a1", email: "one@x.com" }]);
    expect(plan.noAuthAccount).toBe(1);
  });

  it("skips and reports rows that share one auth user", () => {
    const plan = planAuthUserLinks(
      [
        { id: "u2", email: "two@x.com", isAdmin: true },
        { id: "u3", email: "TWO@x.com" },
      ],
      auth
    );
    expect(plan.toLink).toEqual([]);
    expect(plan.duplicates).toHaveLength(1);
    expect(plan.duplicates[0].appUsers.map((r) => [r.id, r.isAdmin])).toEqual([
      ["u2", true],
      ["u3", false],
    ]);
  });

  it("skips rows already linked and rows whose auth user is linked elsewhere", () => {
    const plan = planAuthUserLinks(
      [
        { id: "u4", email: "three@x.com", $user: { id: "a3" } },
        { id: "u5", email: "Three@x.com" },
      ],
      auth
    );
    expect(plan.alreadyLinked).toBe(1);
    expect(plan.toLink).toEqual([]);
    expect(plan.conflicts).toEqual([
      { email: "three@x.com", appUserId: "u5", linkedAppUserId: "u4" },
    ]);
  });
});
