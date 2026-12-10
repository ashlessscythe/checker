/**
 * Plans the users ↔ $users backfill. The link is one-to-one, so an auth user can be
 * linked to only one app `users` row. Anything ambiguous is skipped and reported
 * instead of failing the whole transaction.
 */
export type AppUserRow = {
  id: string;
  email?: string;
  isAdmin?: boolean | string;
  /** Present when the row is already linked. */
  $user?: { id: string } | Array<{ id: string }> | null;
};
export type AuthUserRow = { id: string; email?: string };

export type LinkPlan = {
  toLink: Array<{ appUserId: string; authUserId: string; email: string }>;
  alreadyLinked: number;
  noAuthAccount: number;
  /** Several app rows share one auth email: none of them are linked. */
  duplicates: Array<{ email: string; authUserId: string; appUsers: Array<{ id: string; email: string; isAdmin: boolean }> }>;
  /** The auth user is already linked to a different app row. */
  conflicts: Array<{ email: string; appUserId: string; linkedAppUserId: string }>;
};

const norm = (email: string | undefined) => String(email ?? "").trim().toLowerCase();

function linkedAuthId(row: AppUserRow): string | null {
  const v = row.$user;
  const first = Array.isArray(v) ? v[0] : v;
  return first?.id ?? null;
}

function truthyAdmin(v: unknown): boolean {
  return v !== false && v !== "false" && Boolean(v);
}

export function planAuthUserLinks(users: AppUserRow[], authUsers: AuthUserRow[]): LinkPlan {
  const authIdByEmail = new Map<string, string>();
  for (const a of authUsers) {
    const e = norm(a.email);
    if (e) authIdByEmail.set(e, a.id);
  }

  // Which app row each auth user is already linked to.
  const linkedRowByAuthId = new Map<string, string>();
  for (const u of users) {
    const authId = linkedAuthId(u);
    if (authId) linkedRowByAuthId.set(authId, u.id);
  }

  const plan: LinkPlan = { toLink: [], alreadyLinked: 0, noAuthAccount: 0, duplicates: [], conflicts: [] };
  const candidatesByAuthId = new Map<string, AppUserRow[]>();

  for (const u of users) {
    if (linkedAuthId(u)) {
      plan.alreadyLinked++;
      continue;
    }
    const authId = authIdByEmail.get(norm(u.email));
    if (!authId) {
      plan.noAuthAccount++;
      continue;
    }
    const linkedRow = linkedRowByAuthId.get(authId);
    if (linkedRow) {
      plan.conflicts.push({ email: norm(u.email), appUserId: u.id, linkedAppUserId: linkedRow });
      continue;
    }
    const list = candidatesByAuthId.get(authId) ?? [];
    list.push(u);
    candidatesByAuthId.set(authId, list);
  }

  for (const [authUserId, rows] of Array.from(candidatesByAuthId)) {
    if (rows.length === 1) {
      plan.toLink.push({ appUserId: rows[0].id, authUserId, email: norm(rows[0].email) });
    } else {
      plan.duplicates.push({
        email: norm(rows[0].email),
        authUserId,
        appUsers: rows.map((r) => ({ id: r.id, email: String(r.email ?? ""), isAdmin: truthyAdmin(r.isAdmin) })),
      });
    }
  }
  return plan;
}
