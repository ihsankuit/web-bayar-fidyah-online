import { NextResponse } from "next/server";

import { paymentMethodLabel } from "@/lib/payment-methods";
import { formatQadaBreakdown } from "@/lib/ramadan";
import { createClient } from "@/lib/supabase/server";
import { getCategory } from "@/lib/fidyah";
import { formatDate } from "@/lib/utils";
import { parseSourceGroup, sourceGroup, trafficSource } from "@/lib/traffic-source";
import { donationFilter } from "@/lib/donation-filter";
import { fbclidFromFbc } from "@/lib/tracking/facebook";
import type { Donation } from "@/lib/database.types";

const HEADERS = [
  "Rujukan",
  "Nama",
  "Emel",
  "Telefon",
  "Negeri",
  "Kategori",
  "Hari",
  "Gandaan",
  "Pecahan Qada'",
  "Kadar (RM)",
  "Jumlah (RM)",
  "Kaedah",
  "Status",
  "Tarikh Dicipta",
  "Tarikh Dibayar",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "UTM Term",
  "UTM Content",
  "GCLID",
  "GBRAID",
  "WBRAID",
  "FBCLID",
  "FBC",
  "FBP",
  "Perujuk",
  "Halaman Pertama",
  "Sumber (anggaran)",
  "Mesej",
  "IP Address",
];

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function toRow(d: Donation): string {
  return [
    d.reference,
    d.payer_name,
    d.payer_email,
    d.payer_phone ?? "",
    d.negeri ?? "",
    getCategory(d.category)?.title ?? d.category,
    String(d.days),
    String(d.multiplier),
    d.qada_breakdown?.length ? formatQadaBreakdown(d.qada_breakdown) : "",
    (d.rate_sen / 100).toFixed(2),
    (d.amount_sen / 100).toFixed(2),
    // Keep the original "CHIP" text: spreadsheets already filter on it.
    d.payment_method === "chip" ? "CHIP" : paymentMethodLabel(d.payment_method),
    d.status,
    formatDate(d.created_at),
    d.paid_at ? formatDate(d.paid_at) : "",
    d.utm_source ?? "",
    d.utm_medium ?? "",
    d.utm_campaign ?? "",
    d.utm_term ?? "",
    d.utm_content ?? "",
    d.gclid ?? "",
    d.gbraid ?? "",
    d.wbraid ?? "",
    d.fbclid ?? fbclidFromFbc(d.fbc),
    d.fbc ?? "",
    d.fbp ?? "",
    d.referrer ?? "",
    d.first_page ?? "",
    trafficSource(d),
    d.message ?? "",
    d.client_ip ?? "",
  ]
    .map(csvCell)
    .join(",");
}

export async function GET(request: Request) {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return NextResponse.json(
      { error: "Pangkalan data belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak dibenarkan." }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const term = (params.get("q") ?? "").trim().replace(/[%,()]/g, "");

  let query = supabase
    .from("donations")
    .select("*")
    .order("created_at", { ascending: false });

  // The same filter as the list, so "Eksport CSV" downloads what is on screen
  // (this also makes the "Perlu Semak" tab export correctly).
  const filter = donationFilter(status ?? "all", term);
  if (filter.status) query = query.eq("status", filter.status);
  if (filter.or) query = query.or(filter.or);

  const { data } = await query;
  const source = parseSourceGroup(params.get("source"));
  const rows = ((data as Donation[]) ?? []).filter(
    (d) => !source || sourceGroup(d) === source
  );

  const csv =
    "﻿" + [HEADERS.join(","), ...rows.map(toRow)].join("\r\n");

  const filename = `sumbangan-${status && status !== "all" ? `${status}-` : ""}${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
