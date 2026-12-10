import type { InstantRules } from "@instantdb/react";

// isAdmin / isAuthorized are read through the $users -> users link, which is created
// server-side only (app/api/auth/link-user, scripts/link-auth-users.ts).
const BIND = [
  "isAdmin", "true in auth.ref('$user.appUser.isAdmin')",
  "isAuthorized", "true in auth.ref('$user.appUser.isAuth')",
  "isSignedIn", "auth.id != null",
];

type Allow = { view: string; create: string; update: string; delete: string };
const ns = (allow: Allow) => ({ allow, bind: BIND });

const adminOnly = ns({ view: "isAdmin", create: "isAdmin", update: "isAdmin", delete: "isAdmin" });
const serverOnly = ns({ view: "false", create: "false", update: "false", delete: "false" });
const publicReadAdminWrite = ns({ view: "true", create: "isAdmin", update: "isAdmin", delete: "isAdmin" });
const staffReadWrite = ns({
  view: "isAdmin || isAuthorized",
  create: "isAdmin || isAuthorized",
  update: "isAdmin || isAuthorized",
  delete: "isAdmin",
});

const rules = {
  users: ns({
    view: "true",
    create:
      "isAdmin || (isSignedIn && newData.email == auth.email && newData.isAdmin == false && newData.isAuth == false)",
    update:
      "isAdmin || (isSignedIn && auth.email == data.email && newData.isAdmin == data.isAdmin && newData.isAuth == data.isAuth && newData.email == data.email && newData.barcode == data.barcode)",
    delete: "isAdmin",
  }),
  // Anonymous kiosk reads/creates punches directly (see README of residual risks).
  punches: ns({ view: "true", create: "true", update: "isAdmin", delete: "isAdmin" }),
  departments: ns({ view: "isAdmin || isAuthorized", create: "isAdmin", update: "isAdmin", delete: "isAdmin" }),
  vendorCheckins: ns({ view: "isAdmin || isAuthorized", create: "false", update: "false", delete: "false" }),
  backups: adminOnly,
  visitors: adminOnly,
  revokedPrecheckTokens: adminOnly,
  visitorApprovalNotifyRecipients: adminOnly,
  fireDrillNotificationRecipients: adminOnly,
  fireDrillReportSends: adminOnly,
  fireDrillChecks: adminOnly,
  firedrills: adminOnly,
  fireDrillConfig: staffReadWrite,
  fireDrillSessions: staffReadWrite,
  fireDrillSessionParticipants: staffReadWrite,
  fireDrillAccounts: staffReadWrite,
  visitOptions: publicReadAdminWrite,
  kioskLobbySettings: publicReadAdminWrite,
  vendors: publicReadAdminWrite,
  vendorReasons: publicReadAdminWrite,
  visitorPrecheckRequests: ns({
    view: "true",
    // Anonymous visitors create/edit their own pending row from the pre-check page.
    // They must not change which token/email the row belongs to or set approval fields.
    create:
      "isAdmin || (newData.status == 'pending' && newData.visitorBarcode == '' && newData.visitorUserId == '')",
    update:
      "isAdmin || (data.status == 'pending' && newData.status == 'pending' && newData.token == data.token && newData.email == data.email && newData.visitorBarcode == data.visitorBarcode && newData.visitorUserId == data.visitorUserId)",
    delete: "isAdmin",
  }),
  visitorInvites: serverOnly,
  visitorProtocolDocuments: serverOnly,
  auditLogs: serverOnly,
  apiKeys: serverOnly,
  // The schema is pushed with instant-cli; clients must not create new attributes.
  attrs: { allow: { create: "false" } },
} satisfies InstantRules;

export default rules;
