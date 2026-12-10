/**
 * Backfill: link each app `users` row to its Instant `$users` auth record by email.
 * Usage: npm run link:auth-users [-- --dry-run]
 *
 * Safe to re-run: rows that are already linked are skipped. App rows whose email
 * (ignoring case) matches the same auth user, or whose auth user is already linked
 * to another row, are skipped and listed so they can be cleaned up by hand.
 */
import { requireAdminAPI } from "../lib/instantdb-admin";
import { tx } from "@instantdb/admin";
import { planAuthUserLinks, type AppUserRow, type AuthUserRow } from "../lib/link-auth-users-plan";

async function main() {
  const dry = process.argv.includes("--dry-run");
  const db = requireAdminAPI();
  const data = (await db.query({ users: { $user: {} }, $users: {} })) as {
    users: AppUserRow[];
    $users: AuthUserRow[];
  };
  const plan = planAuthUserLinks(data.users, data.$users);

  console.log(
    `${plan.toLink.length} to link, ${plan.alreadyLinked} already linked, ` +
      `${plan.noAuthAccount} app users with no auth account yet (linked on first login).`
  );

  if (plan.duplicates.length > 0) {
    console.log(
      `\nSkipped ${plan.duplicates.length} email(s) with more than one app user row. ` +
        `Delete or merge the extra rows in the admin page, then re-run:`
    );
    for (const d of plan.duplicates) {
      console.log(`  ${d.email}`);
      for (const r of d.appUsers) {
        console.log(`    users id ${r.id}  email "${r.email}"${r.isAdmin ? "  (admin)" : ""}`);
      }
    }
  }
  if (plan.conflicts.length > 0) {
    console.log(
      `\nSkipped ${plan.conflicts.length} row(s) whose auth user is already linked to another row:`
    );
    for (const c of plan.conflicts) {
      console.log(`  ${c.email}: users id ${c.appUserId} (linked row is ${c.linkedAppUserId})`);
    }
  }

  if (dry) {
    console.log("\nDry run: nothing written.");
    return;
  }
  const ops = plan.toLink.map((l) => tx.users[l.appUserId].link({ $user: l.authUserId }));
  for (let i = 0; i < ops.length; i += 100) {
    await db.transact(ops.slice(i, i + 100));
  }
  console.log(`\nDone. Linked ${ops.length}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
