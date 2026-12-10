import { NextResponse } from "next/server";
import { Resend } from "resend";
import { escapeHtml } from "@/lib/escape-html";
import { visitorPrecheckDisplayName } from "@/lib/visitor-precheck-display";
import { formatVisitorPrecheckWhen } from "@/lib/visitor-precheck-datetime";
import { requireAdminAPI } from "@/lib/instantdb-admin";
import { assertPrecheckLinkActive } from "@/lib/visitor-precheck-link-validation";
import {
  consumeAll,
  publicRouteLimiters as L,
  tooManyRequests,
} from "@/lib/public-route-limits";

export const runtime = "nodejs";

const resendApiKey = process.env.RESEND_API_KEY;
const resendFromEmail = process.env.RESEND_FROM_EMAIL;

const appBaseUrl =
  process.env.NEXT_PUBLIC_APP_BASE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export async function POST(req: Request) {
  if (!resendApiKey || !resendFromEmail) {
    return NextResponse.json({ ok: true });
  }

  try {
    const adminAPI = requireAdminAPI();
    const resend = new Resend(resendApiKey);
    const body = await req.json();

    const email = (body?.email as string | undefined)?.trim().toLowerCase();
    const token = body?.token as string | undefined;
    const who = body?.who as string | undefined;
    const reason = body?.reason as string | undefined;
    const whenTsRaw = body?.whenTs;
    const whenTs =
      typeof whenTsRaw === "number"
        ? whenTsRaw
        : whenTsRaw != null
          ? Number(whenTsRaw)
          : NaN;
    const details = (body?.details as string | undefined) ?? "";
    const visitorFirstName =
      (body?.visitorFirstName as string | undefined)?.trim() ?? "";
    const visitorLastName =
      (body?.visitorLastName as string | undefined)?.trim() ?? "";
    const visitorCompanyName =
      (body?.visitorCompanyName as string | undefined)?.trim() ?? "";
    const invitedName = (body?.invitedName as string | undefined)?.trim();
    const protocolRequired = Boolean(body?.protocolRequired);
    const requestSourceRaw = (body?.requestSource as string | undefined)?.trim();
    const requestSource =
      requestSourceRaw === "kiosk_register"
        ? "kiosk_register"
        : requestSourceRaw === "admin"
          ? "admin"
          : "kiosk_email";

    const visitorDisplayName = visitorPrecheckDisplayName({
      visitorFirstName,
      visitorLastName,
      invitedName: invitedName || undefined,
      email,
    });

    if (
      !email ||
      !token ||
      !who ||
      !reason ||
      !Number.isFinite(whenTs) ||
      whenTs <= 0
    ) {
      return NextResponse.json(
        { error: "Missing required fields for pending email." },
        { status: 400 }
      );
    }

    const gate = await assertPrecheckLinkActive(token);
    if (gate.ok === false) {
      return NextResponse.json({ error: gate.error }, { status: gate.status });
    }
    if (gate.payload.email.trim().toLowerCase() !== email) {
      return NextResponse.json(
        { error: "Token does not match this email address." },
        { status: 403 }
      );
    }

    if (
      !consumeAll([
        [L.pendingEmailPerToken, token],
        [L.pendingEmailGlobal, "global"],
      ])
    ) {
      return tooManyRequests();
    }

    const editUrl = `${appBaseUrl}/visitor/precheck?token=${encodeURIComponent(
      token
    )}`;

    const introBySource =
      requestSource === "kiosk_register"
        ? `You submitted a visitor request <strong>at our check-in tablet</strong>. Visit time was recorded as the moment you registered.`
        : requestSource === "admin"
          ? `We received the details you submitted from your <strong>pre-check invitation</strong>.`
          : `We received the details you submitted after opening the link from our <strong>lobby check-in screen</strong>.`;

    const subjectBySource =
      requestSource === "kiosk_register"
        ? "Visitor request received — waiting for approval (kiosk)"
        : requestSource === "admin"
          ? "Pre-check received — waiting for approval"
          : "Pre-check received — waiting for approval (kiosk link)";

    const whenFormatted = formatVisitorPrecheckWhen(whenTs);
    const whenDisplay =
      whenFormatted && whenFormatted.trim().length > 0 ? whenFormatted : "—";

    const html = `
      <html>
        <body style="font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif; background-color: #f3f4f6; padding: 24px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto;">
            <tr>
              <td style="background-color: #ffffff; border-radius: 8px; padding: 24px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);">
                <h1 style="font-size: 20px; margin: 0 0 12px; color: #111827;">
                  We received your visitor request
                </h1>
                <p style="font-size: 14px; margin: 0 0 16px; color: #374151;">
                  Hi <strong>${escapeHtml(visitorDisplayName)}</strong>,<br/>
                  ${introBySource} Staff approval is still required before you can check in at the kiosk.
                </p>

                <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 16px 0;">
                  <p style="font-size: 14px; margin: 0 0 6px; color: #374151;"><strong>Visitor:</strong> ${escapeHtml(visitorDisplayName)}</p>
                  <p style="font-size: 14px; margin: 0 0 6px; color: #374151;"><strong>Company:</strong> ${escapeHtml(visitorCompanyName) || "—"}</p>
                  <p style="font-size: 14px; margin: 0 0 6px; color: #374151;"><strong>Visiting:</strong> ${escapeHtml(who)}</p>
                  <p style="font-size: 14px; margin: 0 0 6px; color: #374151;"><strong>Reason:</strong> ${escapeHtml(reason)}</p>
                  <p style="font-size: 14px; margin: 0 0 6px; color: #374151;"><strong>When:</strong> ${whenDisplay}</p>
                  ${
                    details?.trim()
                      ? `<p style="font-size: 13px; margin: 10px 0 0; color: #6b7280;"><strong>Details:</strong> ${escapeHtml(details)}</p>`
                      : ""
                  }
                </div>

                <a href="${editUrl}"
                   style="display: inline-block; padding: 10px 20px; border-radius: 9999px; background-color: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; margin: 8px 0 16px;">
                  Edit my pre-check
                </a>
                ${
                  protocolRequired
                    ? `<p style="font-size: 13px; color: #374151; margin: 0 0 12px;">
                  Reminder: your pre-check requires acknowledging read and receipt of the visitor protocol.
                </p>`
                    : ""
                }

                <p style="font-size: 12px; color: #6b7280; margin: 0;">
                  If the button doesn&apos;t work, copy/paste this URL:<br/>
                  <span style="word-break: break-all;">${editUrl}</span>
                </p>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    let emailAttachments:
      | Array<{ filename: string; content: string; contentType: string }>
      | undefined;
    try {
      const attachmentData = await adminAPI.query({
        visitorProtocolDocuments: {
          $: {
            where: { key: "default" },
          },
        },
      });
      const attachment = (attachmentData as any)?.visitorProtocolDocuments?.[0];
      if (
        protocolRequired &&
        attachment?.fileName &&
        attachment?.mimeType &&
        attachment?.contentBase64
      ) {
        emailAttachments = [
          {
            filename: attachment.fileName,
            content: attachment.contentBase64,
            contentType: attachment.mimeType,
          },
        ];
      }
    } catch (attachmentErr) {
      console.error("Failed to load visitor protocol attachment for pending email", attachmentErr);
    }

    await resend.emails.send({
      from: resendFromEmail,
      to: email,
      subject: subjectBySource,
      html,
      attachments: emailAttachments,
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to send pending email." },
      { status: 500 }
    );
  }
}

