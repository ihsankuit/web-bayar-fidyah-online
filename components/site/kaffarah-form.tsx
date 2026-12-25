"use client";

import { useMemo, useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NEGERI } from "@/lib/fidyah";
import {
  KAFFARAH_KINDS,
  MAX_KAFFARAH_UNITS,
  type KaffarahKindId,
} from "@/lib/kaffarah";
import { cn, formatMYR } from "@/lib/utils";
import {
  getStoredAttribution,
  getStoredClickIds,
  getStoredUtm,
} from "@/lib/utm";

/**
 * Pay a kaffarah by card/FPX/QR (CHIP).
 *
 * The amount shown is a convenience: the server prices the order from the kind,
 * the count and the current rate, and refuses it if the figure here is stale.
 * Two declarations are collected and recorded with the donation: that the payer
 * cannot do the earlier options (only for jimak and zihar, where feeding is a
 * last resort) and that they appoint the organisation to buy and distribute the
 * food on their behalf.
 */
export function KaffarahForm({ rateSen }: { rateSen: number }) {
  const [kindId, setKindId] = useState<KaffarahKindId>("kaffarah_jimak");
  const [units, setUnits] = useState(1);
  const [eligibility, setEligibility] = useState(false);
  const [wakalah, setWakalah] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [negeri, setNegeri] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // The server's figure when it disagreed with this page's rate (the page can
  // be a few minutes old). Applies only to the kind and count it was given for.
  const [serverAmount, setServerAmount] = useState<{
    key: string;
    amountSen: number;
  } | null>(null);

  const kind = KAFFARAH_KINDS.find((k) => k.id === kindId)!;
  const persons = kind.persons * units;
  const orderKey = `${kindId}:${units}`;
  const totalSen = useMemo(
    () =>
      serverAmount?.key === orderKey ? serverAmount.amountSen : persons * rateSen,
    [serverAmount, orderKey, persons, rateSen]
  );

  function setCount(value: number) {
    setUnits(Math.min(MAX_KAFFARAH_UNITS, Math.max(1, value || 1)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Sila masukkan nama anda.");
    if (!email.trim()) return toast.error("Sila masukkan alamat emel anda.");
    if (kind.needsEligibility && !eligibility)
      return toast.error("Sila sahkan pengakuan tidak mampu memerdekakan hamba atau berpuasa.");
    if (!wakalah)
      return toast.error("Sila sahkan perwakilan membeli dan mengagihkan makanan.");

    setSubmitting(true);
    try {
      const res = await fetch("/api/fidyah/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          negeri,
          category: kind.id,
          // Not used for a kaffarah: the server prices it from `units`.
          days: 1,
          multiplier: 1,
          units,
          kaffarahAck: { eligibility, wakalah },
          expectedFidyahSen: totalSen,
          message,
          method: "chip",
          upsellAccepted: false,
          ...(getStoredUtm() ?? {}),
          ...(getStoredClickIds() ?? {}),
          ...(getStoredAttribution() ?? {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.code === "AMOUNT_CHANGED") {
          if (typeof data.amountSen === "number") {
            setServerAmount({ key: orderKey, amountSen: data.amountSen });
          }
          toast.error(data.error);
          setSubmitting(false);
          return;
        }
        throw new Error(data.error ?? "Ralat tidak dijangka.");
      }

      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: "begin_checkout",
        event_id: data.reference,
        transaction_id: data.reference,
        value: totalSen / 100,
        currency: "MYR",
        payment_method: "chip",
      });

      if (data.url) {
        window.location.href = data.url as string;
      } else {
        throw new Error("Pautan pembayaran tidak diterima.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Pembayaran gagal dimulakan."
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Jenis kaffarah</legend>
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
          {KAFFARAH_KINDS.map((k) => {
            const selected = k.id === kindId;
            return (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setKindId(k.id)}
                className={cn(
                  "min-h-14 rounded-lg border p-4 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-accent"
                )}
              >
                <span className="block text-sm font-semibold">{k.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {k.persons} orang miskin · {formatMYR(k.persons * rateSen)}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="kaffarah-units">Bilangan kaffarah</Label>
        <div className="flex max-w-xs items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 sm:h-10 sm:w-10"
            aria-label="Kurangkan bilangan kaffarah"
            disabled={units <= 1}
            onClick={() => setCount(units - 1)}
          >
            <Minus />
          </Button>
          <Input
            id="kaffarah-units"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_KAFFARAH_UNITS}
            value={units}
            onChange={(e) => setCount(Number(e.target.value))}
            className="h-11 text-center sm:h-10"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 sm:h-10 sm:w-10"
            aria-label="Tambah bilangan kaffarah"
            disabled={units >= MAX_KAFFARAH_UNITS}
            onClick={() => setCount(units + 1)}
          >
            <Plus />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Satu kaffarah = {kind.persons} orang miskin. Pilih lebih daripada satu
          jika anda menunaikan beberapa kali.
        </p>
      </div>

      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {persons} orang × {formatMYR(rateSen)}
          </span>
          <span>Jumlah</span>
        </div>
        <div className="mt-1 flex items-end justify-between">
          <span className="text-sm text-muted-foreground">Perlu dibayar</span>
          <span className="text-3xl font-bold text-primary">
            {formatMYR(totalSen)}
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {kind.needsEligibility && (
          <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
            <input
              type="checkbox"
              checked={eligibility}
              onChange={(e) => setEligibility(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            />
            <span>
              Saya mengakui tidak mampu memerdekakan hamba dan tidak mampu
              berpuasa dua bulan berturut-turut (kerana sakit, usia lanjut atau
              sebab lain yang diterima syarak), maka saya menunaikan kaffarah
              ini dengan memberi makan.
            </span>
          </label>
        )}
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
          <input
            type="checkbox"
            checked={wakalah}
            onChange={(e) => setWakalah(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            Saya mewakilkan Pertubuhan Ihsanku Malaysia untuk membeli makanan
            dan mengagihkannya kepada {kind.persons} orang miskin yang
            berlainan bagi setiap kaffarah, bagi pihak saya.
          </span>
        </label>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="kf-name">Nama penuh</Label>
          <Input
            id="kf-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama seperti dalam kad pengenalan"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="kf-email">Emel</Label>
          <Input
            id="kf-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@contoh.com"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="kf-phone">No. telefon (pilihan)</Label>
          <Input
            id="kf-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0123456789"
          />
          <p className="text-xs text-muted-foreground">
            Jika diisi, anda bersetuju menerima resit dan peringatan pembayaran
            melalui WhatsApp.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="kf-negeri">Negeri (pilihan)</Label>
          <Select value={negeri} onValueChange={setNegeri}>
            <SelectTrigger id="kf-negeri">
              <SelectValue placeholder="Pilih negeri" />
            </SelectTrigger>
            <SelectContent>
              {NEGERI.map((n) => (
                <SelectItem key={n} value={n}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="kf-message">Catatan (pilihan)</Label>
        <Textarea
          id="kf-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={500}
          rows={3}
        />
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting && <Loader2 className="animate-spin" />}
        Bayar {formatMYR(totalSen)} Sekarang
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Pembayaran diproses dengan selamat melalui CHIP (FPX, kad &amp; QR).
        Resit dihantar ke emel anda.
      </p>
    </form>
  );
}
