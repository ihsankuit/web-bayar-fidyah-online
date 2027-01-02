"use server";

import { formatQadaBreakdown } from "@/lib/ramadan";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  confirmDonationPaid,
  deleteDonation,
  settleDonationByReference,
} from "@/lib/donations";
import { getPurchase } from "@/lib/chip";
import { getCategory } from "@/lib/fidyah";
import { sendFollowUpEmail, sendReceiptEmail } from "@/lib/resend";
import { logActivity } from "@/lib/activity-log";
import { applyFollowUpVariables, paymentLink } from "@/lib/followup";
import {
  getMurpatiSettings,
  isMurpatiSessionConnected,
  normalizeMalaysianPhone,
  isOfficialSession,
  sendMurpatiTemplate,
  sendMurpatiText,
} from "@/lib/murpati";
import { reminderMessage } from "@/lib/whatsapp-templates";
import type { Donation } from "@/lib/database.types";
import { isApiRecorded } from "@/lib/payment-methods";
import { donationFilter, searchTerm } from "@/lib/donation-filter";
import { parseSourceGroup, sourceGroup } from "@/lib/traffic-source";
import { getFollowUpSettings, stageIndexForCount } from "@/lib/followup";
import {
  duplicateFlag,
  RELATED_WINDOW_DAYS,
  type PayerRecord,
} from "@/lib/duplicate-payers";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  return supabase;
}

function revalidateAll() {
  revalidatePath("/admin/sumbangan");
  revalidatePath("/admin");
}

/** Re-check a pending/failed donation's true status directly against CHIP. */
export async function recheckChipStatus(formData: FormData) {
  const supabase = await requireUser();
  const id = formData.get("id") as string;
  if (!id) return;

  const { data: donation } = await supabase
    .from("donations")
    .select("*")
    .eq("id", id)
    .maybeSingle<Donation>();

  if (!donation?.chip_purchase_id) return;

  try {
    const purchase = await getPurchase(donation.chip_purchase_id);
    const paid = purchase.status === "paid";
    await settleDonationByReference(donation.reference, paid, null);
    await logActivity("donation.recheck_chip", {
      reference: donation.reference,
      chip_status: purchase.status,
    });
  } catch (err) {
    console.error("[sumbangan/recheckChipStatus] failed:", err);
  }
  revalidateAll();
}

/** Confirm a manual bank transfer donation as paid (admin verified the proof). */
export async function confirmManualPayment(formData: FormData) {
  await requireUser();
  const id = formData.get("id") as string;
  if (!id) return;

  // Logged only when THIS click is what confirmed it: if two staff press the
  // button together, one confirms and the other finds it already done.
  const { donation, confirmed } = await confirmDonationPaid(id);
  if (donation && confirmed) {
    await logActivity("donation.confirm_manual_paid", {
      reference: donation.reference,
      amount_sen: donation.amount_sen,
      method: donation.payment_method,
      source: donation.utm_source ?? "-",
      proof: donation.proof_of_payment_path ? "ada" : "tiada",
    });
  }
  revalidateAll();
}

/** Manually resend the payment receipt email for an already-paid donation. */
export async function resendReceipt(formData: FormData) {
  const supabase = await requireUser();
  const id = formData.get("id") as string;
  if (!id) return;

  const { data: donation } = await supabase
    .from("donations")
    .select("*")
    .eq("id", id)
    .maybeSingle<Donation>();

  if (!donation || donation.status !== "paid") return;

  await sendReceiptEmail(donation);
  await logActivity("donation.resend_receipt", {
    reference: donation.reference,
    to: donation.payer_email,
  });
  revalidateAll();
}

export interface FollowUpState {
  error?: string;
  ok?: boolean;
  message?: string;
}

/** The WhatsApp connection, looked up once and shared by a batch of sends. */
interface WhatsAppState {
  settings: Awaited<ReturnType<typeof getMurpatiSettings>>;
  connected: boolean;
}

async function loadWhatsAppState(): Promise<WhatsAppState> {
  const settings = await getMurpatiSettings();
  const configured = Boolean(settings.apiKey && settings.sessionId);
  return {
    settings,
    connected: configured ? await isMurpatiSessionConnected(settings) : false,
  };
}

interface FollowUpTexts {
  whatsapp: string;
  emailSubject: string;
  emailBody: string;
}

/**
 * Send one follow-up to one payer over the chosen channels. Returns what went
 * out and what did not, in words an admin can read; it never throws, so a
 * batch carries on past one bad recipient.
 */
async function deliverFollowUp(
  donation: Donation,
  channels: { whatsapp: boolean; email: boolean },
  texts: FollowUpTexts,
  wa: WhatsAppState | null
): Promise<{ sent: string[]; failed: string[] }> {
  const sent: string[] = [];
  const failed: string[] = [];

  if (channels.whatsapp) {
    const phone = normalizeMalaysianPhone(donation.payer_phone ?? "");
    if (!phone) {
      failed.push("WhatsApp (tiada no. telefon sah)");
    } else if (!wa || !wa.settings.apiKey || !wa.settings.sessionId) {
      failed.push("WhatsApp (Murpati belum disediakan di Integrasi)");
    } else if (!wa.connected) {
      failed.push("WhatsApp (peranti Murpati tidak disambung)");
    } else if (isOfficialSession(wa.settings)) {
      // Official number: only the approved reminder template can be sent, so
      // the text in the dialog is not what goes out here.
      const result = await sendMurpatiTemplate(
        wa.settings,
        phone,
        reminderMessage(donation, (donation.followup_count ?? 0) + 1)
      );
      if (result.ok) sent.push("WhatsApp");
      else failed.push(`WhatsApp (${result.error})`);
    } else {
      const message = applyFollowUpVariables(texts.whatsapp, donation);
      if (!message) {
        failed.push("WhatsApp (mesej kosong)");
      } else {
        const result = await sendMurpatiText(wa.settings, phone, message);
        if (result.ok) sent.push("WhatsApp");
        else failed.push(`WhatsApp (${result.error})`);
      }
    }
  }

  if (channels.email) {
    const subject = applyFollowUpVariables(texts.emailSubject, donation);
    const body = applyFollowUpVariables(texts.emailBody, donation);
    if (!subject || !body) {
      failed.push("Emel (tajuk atau kandungan kosong)");
    } else {
      const ok = await sendFollowUpEmail(
        donation.payer_email,
        subject,
        body,
        paymentLink(donation)
      );
      if (ok) sent.push("Emel");
      else failed.push("Emel (hantar gagal — semak tetapan Resend)");
    }
  }

  return { sent, failed };
}

/**
 * Count the follow-up against the donation. The reminder going out matters
 * more than the bookkeeping, so a failure here does not fail the action, but
 * it must not pass silently either: an admin who sees "sent" while the
 * counter stays at zero cannot tell how many times they have chased the same
 * payer. Returns a warning to show, or "".
 */
async function recordFollowUp(donation: Donation): Promise<string> {
  // Write through the service-role client: the `donations` table has RLS
  // with an admin SELECT policy but no UPDATE policy, so a user-scoped
  // update matches zero rows and returns no error — the counter would stay
  // at 0 despite a "sent" result. The admin client bypasses RLS.
  const admin = createAdminClient();
  const { error } = await admin
    .from("donations")
    .update({
      followup_count: (donation.followup_count ?? 0) + 1,
      last_followup_at: new Date().toISOString(),
    })
    .eq("id", donation.id);
  if (!error) return "";
  console.error("[followup] could not record the count:", error);
  return " Amaran: kiraan susulan tidak direkod — lajur followup_count/last_followup_at mungkin belum wujud dalam pangkalan data (lihat supabase/schema.sql).";
}

/**
 * Send a manually-composed follow-up reminder (WhatsApp and/or email) to a
 * payer whose payment is still pending or has failed. The admin edits the
 * text in the dialog before sending; variable tags are substituted here with
 * this donation's own values.
 */
export async function sendFollowUp(
  _prev: FollowUpState,
  formData: FormData
): Promise<FollowUpState> {
  const supabase = await requireUser();
  const id = formData.get("id") as string;
  if (!id) return { error: "Sumbangan tidak sah." };

  const viaWhatsapp = formData.get("via_whatsapp") === "on";
  const viaEmail = formData.get("via_email") === "on";
  if (!viaWhatsapp && !viaEmail) {
    return { error: "Sila pilih sekurang-kurangnya satu saluran (WhatsApp atau emel)." };
  }

  const { data: donation } = await supabase
    .from("donations")
    .select("*")
    .eq("id", id)
    .maybeSingle<Donation>();
  if (!donation) return { error: "Rekod sumbangan tidak dijumpai." };
  if (donation.status === "paid") {
    return { error: "Sumbangan ini sudah dibayar — tiada susulan diperlukan." };
  }

  const field = (name: string) => ((formData.get(name) as string) || "").trim();
  const { sent, failed } = await deliverFollowUp(
    donation,
    { whatsapp: viaWhatsapp, email: viaEmail },
    {
      whatsapp: field("whatsapp_message"),
      emailSubject: field("email_subject"),
      emailBody: field("email_body"),
    },
    viaWhatsapp ? await loadWhatsAppState() : null
  );

  const countWarning = sent.length > 0 ? await recordFollowUp(donation) : "";

  await logActivity("donation.followup", {
    reference: donation.reference,
    status: donation.status,
    // Which step of the sequence went out, so the log reads as a history of
    // how a payer was chased rather than a run of identical entries.
    stage: field("stage_name") || "-",
    sent: sent.join(", ") || "-",
    failed: failed.join(", ") || "-",
  });

  revalidateAll();

  if (sent.length === 0) {
    return { error: `Susulan gagal dihantar — ${failed.join("; ")}` };
  }
  return {
    ok: true,
    message:
      `Susulan dihantar melalui ${sent.join(" & ")}.` +
      (failed.length > 0 ? ` Gagal: ${failed.join("; ")}.` : "") +
      countWarning,
  };
}

export interface EditDonationState {
  error?: string;
  ok?: boolean;
  message?: string;
}

const editSchema = z.object({
  payer_name: z.string().trim().min(1, "Nama pembayar diperlukan.").max(120),
  payer_email: z.string().trim().email("Alamat emel tidak sah.").max(160),
  payer_phone: z.string().trim().max(30),
  negeri: z.string().trim().max(60),
  category: z.string().trim().min(1),
  days: z.coerce
    .number()
    .int()
    .min(1, "Bilangan hari mesti sekurang-kurangnya 1.")
    // Lewat qada' stores the days charged across all years, which can
    // run well past a year's worth.
    .max(10_000, "Bilangan hari tidak boleh melebihi 10,000."),
  multiplier: z.coerce
    .number()
    .int()
    .min(1, "Gandaan mesti sekurang-kurangnya 1.")
    .max(20, "Gandaan tidak boleh melebihi 20."),
  amount: z.coerce.number().min(1, "Jumlah minimum ialah RM1.00").max(1_000_000),
  message: z.string().trim().max(500),
  status: z.enum(["pending", "paid", "failed"]),
});

/** Human-readable field labels for the activity log, so the audit trail reads. */
const FIELD_LABELS: Record<string, string> = {
  payer_name: "nama",
  payer_email: "emel",
  payer_phone: "telefon",
  negeri: "negeri",
  category: "kategori",
  days: "hari",
  multiplier: "gandaan",
  amount_sen: "jumlah (sen)",
  message: "catatan",
  status: "status",
};

/**
 * Edit a donation record and, optionally, settle it.
 *
 * This exists for payments that happened outside the gateway: a payer whose
 * CHIP attempt failed, who then paid some other way and sent the receipt over
 * WhatsApp. The admin uploads that receipt against the record and confirms
 * it here, which is the only way such a payment ever reaches `paid`.
 *
 * Field changes are written before any status change, so that a confirmation
 * sends the receipt with the corrected amount rather than the stale one. The
 * before/after of every changed field goes to the activity log — this action
 * can move money figures, so it must not be silent.
 */
export async function updateDonation(
  _prev: EditDonationState,
  formData: FormData
): Promise<EditDonationState> {
  const supabase = await requireUser();
  const id = formData.get("id") as string;
  if (!id) return { error: "Sumbangan tidak sah." };

  const parsed = editSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Maklumat tidak sah." };
  }
  const input = parsed.data;

  if (!getCategory(input.category)) {
    return { error: "Kategori tidak sah." };
  }

  const { data: donation } = await supabase
    .from("donations")
    .select("*")
    .eq("id", id)
    .maybeSingle<Donation>();
  if (!donation) return { error: "Rekod sumbangan tidak dijumpai." };

  // Ringgit in the form, sen in the database. Rounding rather than truncating
  // so RM100.10 doesn't quietly become RM100.09.
  const amountSen = Math.round(input.amount * 100);

  const fields = {
    payer_name: input.payer_name,
    payer_email: input.payer_email,
    payer_phone: input.payer_phone || null,
    negeri: input.negeri || null,
    category: input.category,
    days: input.days,
    multiplier: input.multiplier,
    amount_sen: amountSen,
    message: input.message || null,
  };

  const changes: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    const before = donation[key as keyof Donation] ?? null;
    if (before !== value) {
      changes[FIELD_LABELS[key] ?? key] = `${before ?? "-"} → ${value ?? "-"}`;
    }
  }

  // A lewat qada' payment keeps a per-year breakdown. If the admin changes
  // anything that figure depends on, that breakdown no longer adds up to the
  // record, so it is dropped and the receipt falls back to one line that
  // matches the corrected figures. The old working goes to the activity log.
  const update: Record<string, unknown> = { ...fields };
  const breakdown = donation.qada_breakdown;
  if (
    breakdown &&
    breakdown.length > 0 &&
    (donation.category !== fields.category ||
      donation.days !== fields.days ||
      donation.multiplier !== fields.multiplier ||
      donation.amount_sen !== fields.amount_sen)
  ) {
    update.qada_breakdown = null;
    changes["Pecahan qada'"] = `${formatQadaBreakdown(breakdown)} → dikosongkan`;
  }

  // Writes go through the service-role client. `donations` has an admin
  // SELECT policy but no UPDATE policy, so an update through the admin's own
  // session matches zero rows and returns no error: the edit would report
  // success and change nothing. The caller was already authenticated above.
  const admin = createAdminClient();

  if (Object.keys(changes).length > 0) {
    const { data: written, error } = await admin
      .from("donations")
      .update(update)
      .eq("id", id)
      .select("id");
    if (error) {
      console.error("[sumbangan/updateDonation] update failed:", error);
      return { error: `Gagal menyimpan perubahan: ${error.message}` };
    }
    if (!written || written.length === 0) {
      return { error: "Perubahan tidak disimpan: rekod tidak dikemaskini." };
    }
  }

  // Status is handled separately from the plain fields: moving to `paid` has
  // to go through markDonationPaid so the receipt, the WhatsApp confirmation,
  // the server-side conversion and the webhook each fire exactly once.
  let statusNote = "";
  if (input.status !== donation.status) {
    changes[FIELD_LABELS.status] = `${donation.status} → ${input.status}`;

    if (input.status === "paid") {
      const { donation: settled, confirmed } = await confirmDonationPaid(id);
      if (!settled) return { error: "Gagal mengesahkan pembayaran." };
      statusNote = confirmed
        ? " Resit dihantar kepada pembayar."
        : " Sudah disahkan oleh orang lain; tiada resit dihantar semula.";
      if (confirmed && donation.payment_method !== "chip") {
        await logActivity("donation.confirm_manual_paid", {
          reference: donation.reference,
          amount_sen: settled.amount_sen,
          method: donation.payment_method,
          source: donation.utm_source ?? "-",
          proof: donation.proof_of_payment_path ? "ada" : "tiada",
          via: "sunting",
        });
      }
    } else {
      // Reversing a confirmation. Nothing is sent, and paid_at is cleared so
      // the record doesn't claim a payment time for a payment that is no
      // longer confirmed.
      const { data: reverted, error } = await admin
        .from("donations")
        .update({ status: input.status, paid_at: null })
        .eq("id", id)
        .select("id");
      if (error) return { error: `Gagal menukar status: ${error.message}` };
      if (!reverted || reverted.length === 0) {
        return { error: "Status tidak ditukar: rekod tidak dikemaskini." };
      }
      statusNote =
        donation.status === "paid"
          ? " Pengesahan pembayaran ditarik balik."
          : "";
    }
  }

  if (Object.keys(changes).length === 0) {
    return { ok: true, message: "Tiada perubahan untuk disimpan." };
  }

  await logActivity("donation.edit", {
    reference: donation.reference,
    ...changes,
  });

  revalidateAll();
  return {
    ok: true,
    message: `Sumbangan ${donation.reference} dikemaskini.${statusNote}`,
  };
}

/** Permanently delete a donation record. */
export async function deleteDonationAction(formData: FormData) {
  await requireUser();
  const id = formData.get("id") as string;
  if (!id) return;

  const donation = await deleteDonation(id);
  if (donation) {
    await logActivity("donation.delete", {
      reference: donation.reference,
      payer_name: donation.payer_name,
      amount_sen: donation.amount_sen,
      status: donation.status,
    });
  }
  revalidateAll();
}

export interface BulkState {
  error?: string;
  ok?: boolean;
  message?: string;
}

/** Most records one bulk action will touch, so a request cannot run for minutes. */
const BULK_DELETE_LIMIT = 100;
const BULK_FOLLOWUP_LIMIT = 25;
/** Stop sending after this long; the rest are reported, not silently dropped. */
const BULK_TIME_BUDGET_MS = 45_000;
/** A payer chased within this long is not chased again by a bulk run. */
const RECENT_FOLLOWUP_MS = 24 * 3_600_000;

function selectedIds(formData: FormData): string[] {
  return [
    ...new Set(
      formData
        .getAll("ids")
        .map((v) => String(v))
        .filter(Boolean)
    ),
  ];
}

/**
 * The records a bulk action applies to: either the ticked ids, or, when the
 * admin chose "all N that match the filter", whatever the list's own filter
 * matches (re-run here, not trusted from the browser). Paid records are left
 * out of the filtered set up front, since no bulk action acts on them.
 */
async function resolveTargets(
  supabase: Awaited<ReturnType<typeof requireUser>>,
  formData: FormData,
  cap: number
): Promise<{ donations: Donation[]; matching: boolean; total: number }> {
  if (formData.get("all_matching") === "1") {
    const filter = donationFilter(
      String(formData.get("filter_status") || "all"),
      searchTerm(String(formData.get("filter_q") || "").trim())
    );
    let query = supabase
      .from("donations")
      .select("*", { count: "exact" })
      .neq("status", "paid")
      .order("created_at", { ascending: false });
    if (filter.status) query = query.eq("status", filter.status);
    if (filter.or) query = query.or(filter.or);

    // A source filter is decided in code (see lib/traffic-source), so scan the
    // rows the other filters match and keep the ones in that group.
    const source = parseSourceGroup(String(formData.get("filter_source") || ""));
    if (source) {
      const { data } = await query.limit(5000);
      const kept = ((data as Donation[]) ?? []).filter(
        (d) => sourceGroup(d) === source
      );
      return {
        donations: kept.slice(0, cap),
        matching: true,
        total: kept.length,
      };
    }

    const { data, count } = await query.limit(cap);
    return {
      donations: (data as Donation[]) ?? [],
      matching: true,
      total: count ?? 0,
    };
  }
  const ids = selectedIds(formData);
  const { data } = ids.length
    ? await supabase.from("donations").select("*").in("id", ids)
    : { data: [] };
  const donations = (data as Donation[]) ?? [];
  return { donations, matching: false, total: donations.length };
}

/**
 * Delete the selected records. Only pending and failed ones: a paid donation is
 * a financial record, so it is skipped here and has to be deleted on its own,
 * deliberately, with the single-record button.
 */
export async function bulkDeleteDonations(
  _prev: BulkState,
  formData: FormData
): Promise<BulkState> {
  const supabase = await requireUser();
  const matching = formData.get("all_matching") === "1";
  const ids = selectedIds(formData);
  if (!matching && ids.length === 0) return { error: "Tiada rekod dipilih." };
  if (!matching && ids.length > BULK_DELETE_LIMIT) {
    return { error: `Pilih paling banyak ${BULK_DELETE_LIMIT} rekod sekali.` };
  }

  const target = await resolveTargets(supabase, formData, BULK_DELETE_LIMIT);
  const donations = target.donations;
  if (donations.length === 0) return { error: "Tiada rekod untuk dipadam." };

  const paid = donations.filter((d) => d.status === "paid");
  let deleted = 0;
  for (const d of donations) {
    if (d.status === "paid") continue;
    const removed = await deleteDonation(d.id);
    if (!removed) continue;
    deleted++;
    await logActivity("donation.delete", {
      reference: removed.reference,
      payer_name: removed.payer_name,
      amount_sen: removed.amount_sen,
      status: removed.status,
      via: matching ? "bulk-filter" : "bulk",
    });
  }

  revalidateAll();

  const skipped =
    paid.length > 0
      ? ` ${paid.length} rekod berjaya dilangkau: padam satu persatu jika perlu.`
      : "";
  const remaining =
    matching && target.total > deleted
      ? ` Baki ${target.total - deleted} rekod belum diproses: ulang untuk memadam baki.`
      : "";
  if (deleted === 0) {
    return { error: `Tiada rekod dipadam.${skipped}` };
  }
  return { ok: true, message: `${deleted} rekod dipadam.${skipped}${remaining}` };
}

/**
 * Send the follow-up to every selected payer who still owes one. Each gets the
 * step of the sequence matching how often they have been chased (1, 2, 3); the
 * text is the saved wording, not something typed per person. A payer is
 * skipped, not chased, when they have already paid, the record was entered by
 * hand or over the API, or another attempt of theirs (same e-mail or phone)
 * has since paid: the retry that finally worked is the usual reason a failed
 * record is still sitting in the list.
 */
export async function bulkFollowUp(
  _prev: BulkState,
  formData: FormData
): Promise<BulkState> {
  const supabase = await requireUser();
  const matching = formData.get("all_matching") === "1";
  const ids = selectedIds(formData);
  if (!matching && ids.length === 0) return { error: "Tiada rekod dipilih." };
  if (!matching && ids.length > BULK_FOLLOWUP_LIMIT) {
    return {
      error: `Pilih paling banyak ${BULK_FOLLOWUP_LIMIT} rekod untuk susulan sekali.`,
    };
  }
  const channels = {
    whatsapp: formData.get("via_whatsapp") === "on",
    email: formData.get("via_email") === "on",
  };
  if (!channels.whatsapp && !channels.email) {
    return { error: "Sila pilih sekurang-kurangnya satu saluran (WhatsApp atau emel)." };
  }

  // For "everything filtered", look at more than will be sent: many are
  // skipped (chased lately, already paid later), and only then is the cap on
  // what actually goes out applied.
  const { donations } = await resolveTargets(supabase, formData, 300);
  if (donations.length === 0) return { error: "Rekod tidak dijumpai." };

  // Other records of the same payers, to tell a real unpaid payer from one who
  // paid on the second try.
  const times = donations.map((d) => Date.parse(d.created_at));
  const pad = RELATED_WINDOW_DAYS * 86_400_000;
  const { data: poolRows } = await supabase
    .from("donations")
    .select("id, payer_email, payer_phone, status, created_at, amount_sen")
    .gte("created_at", new Date(Math.min(...times) - pad).toISOString())
    .lte("created_at", new Date(Math.max(...times) + pad).toISOString())
    .limit(5000);
  const pool = (poolRows as PayerRecord[]) ?? [];

  const [templates, wa] = await Promise.all([
    getFollowUpSettings(),
    channels.whatsapp ? loadWhatsAppState() : Promise.resolve(null),
  ]);

  const skipped = { paid: 0, manual: 0, laterPaid: 0, recent: 0 };
  let attempts = 0;
  const started = Date.now();
  let delivered = 0;
  let failedCount = 0;
  let notReached = 0;
  const problems: string[] = [];
  let countWarning = "";

  for (const d of donations) {
    if (d.status === "paid") {
      skipped.paid++;
      continue;
    }
    if (isApiRecorded(d.payment_method)) {
      skipped.manual++;
      continue;
    }
    const flag = duplicateFlag(d, pool);
    if (flag?.attempts.some((a) => a.id !== d.id && a.status === "paid")) {
      skipped.laterPaid++;
      continue;
    }
    // Chased in the last day: leave them be. This also means running the
    // same filtered selection again moves on to the next payers instead of
    // messaging the first ones twice.
    if (
      d.last_followup_at &&
      Date.now() - Date.parse(d.last_followup_at) < RECENT_FOLLOWUP_MS
    ) {
      skipped.recent++;
      continue;
    }
    if (
      attempts >= BULK_FOLLOWUP_LIMIT ||
      Date.now() - started > BULK_TIME_BUDGET_MS
    ) {
      notReached++;
      continue;
    }
    attempts++;

    const stage =
      templates.stages[stageIndexForCount(templates, d.followup_count)] ??
      templates.stages[0];
    const { sent, failed } = await deliverFollowUp(
      d,
      channels,
      {
        whatsapp: stage?.whatsapp_message ?? "",
        emailSubject: stage?.email_subject ?? "",
        emailBody: stage?.email_body ?? "",
      },
      wa
    );
    if (sent.length > 0) {
      delivered++;
      const warning = await recordFollowUp(d);
      if (warning) countWarning = warning;
    }
    if (failed.length > 0) {
      failedCount++;
      problems.push(`${d.reference}: ${failed.join("; ")}`);
    }
    await logActivity("donation.followup", {
      reference: d.reference,
      status: d.status,
      stage: stage?.name ?? "-",
      sent: sent.join(", ") || "-",
      failed: failed.join(", ") || "-",
      via: "bulk",
    });
  }

  revalidateAll();

  const skippedTotal =
    skipped.paid + skipped.manual + skipped.laterPaid + skipped.recent;
  const parts = [
    `${delivered} pembayar dihubungi`,
    failedCount > 0 ? `${failedCount} ada kegagalan` : "",
    skipped.laterPaid > 0
      ? `${skipped.laterPaid} dilangkau kerana sudah ada bayaran berjaya`
      : "",
    skipped.recent > 0
      ? `${skipped.recent} dilangkau kerana sudah dihubungi dalam 24 jam`
      : "",
    skipped.paid + skipped.manual > 0
      ? `${skipped.paid + skipped.manual} dilangkau (sudah dibayar atau direkod manual)`
      : "",
    notReached > 0 ? `${notReached} belum dihantar kerana had masa, ulang untuk baki` : "",
  ].filter(Boolean);
  const detail = problems.length > 0 ? ` Butiran: ${problems.slice(0, 5).join(" | ")}` : "";

  if (delivered === 0) {
    return {
      error: `Tiada susulan dihantar. ${parts.slice(1).join("; ") || `${skippedTotal} dilangkau`}.${detail}`,
    };
  }
  return { ok: true, message: `${parts.join("; ")}.${detail}${countWarning}` };
}
