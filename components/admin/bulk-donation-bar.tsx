"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  bulkDeleteDonations,
  bulkFollowUp,
  type BulkState,
} from "@/app/admin/(panel)/sumbangan/actions";

/** The id the row checkboxes name in their `form` attribute. */
export const BULK_FORM_ID = "bulk-form";
const SELECTION_EVENT = "bulk-selection";

function boxes(): HTMLInputElement[] {
  return Array.from(
    document.querySelectorAll<HTMLInputElement>(
      `input[name="ids"][form="${BULK_FORM_ID}"]`
    )
  );
}

function announce() {
  window.dispatchEvent(new Event(SELECTION_EVENT));
}

/** Header checkbox: ticks or clears every row on this page. */
export function SelectAllDonations() {
  return (
    <input
      type="checkbox"
      aria-label="Pilih semua rekod pada halaman ini"
      className="h-4 w-4 rounded border-input"
      onChange={(e) => {
        for (const box of boxes()) box.checked = e.target.checked;
        announce();
      }}
    />
  );
}

/** One row's checkbox. Lives in the table but belongs to the bar's form. */
export function SelectDonation({
  id,
  label,
}: {
  id: string;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      name="ids"
      value={id}
      form={BULK_FORM_ID}
      aria-label={`Pilih ${label}`}
      className="h-4 w-4 rounded border-input"
      onChange={announce}
    />
  );
}

function Busy({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return pending ? (
    <span className="inline-flex items-center gap-2">
      <Loader2 className="h-4 w-4 animate-spin" /> Memproses...
    </span>
  ) : (
    <>{children}</>
  );
}

/**
 * The bar that appears once something is ticked: follow up, delete, clear.
 * The row checkboxes sit in the table and reach this form through their
 * `form` attribute, because the table already contains forms of its own and
 * forms cannot nest.
 */
export function BulkDonationBar({
  officialWhatsapp,
}: {
  officialWhatsapp: boolean;
}) {
  const [count, setCount] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const [followState, followAction] = useActionState<BulkState, FormData>(
    bulkFollowUp,
    {}
  );
  const [deleteState, deleteAction] = useActionState<BulkState, FormData>(
    bulkDeleteDonations,
    {}
  );

  useEffect(() => {
    const update = () => setCount(boxes().filter((b) => b.checked).length);
    window.addEventListener(SELECTION_EVENT, update);
    return () => window.removeEventListener(SELECTION_EVENT, update);
  }, []);

  // Report the outcome, then clear the ticks: the records may be gone, and a
  // second click on the same selection would send the same reminders again.
  useEffect(() => {
    if (followState.error) toast.error(followState.error);
    else if (followState.ok) toast.success(followState.message);
    if (followState.ok || followState.error) {
      for (const box of boxes()) box.checked = false;
      announce();
    }
  }, [followState]);
  useEffect(() => {
    if (deleteState.error) toast.error(deleteState.error);
    else if (deleteState.ok) toast.success(deleteState.message);
    if (deleteState.ok || deleteState.error) {
      for (const box of boxes()) box.checked = false;
      announce();
    }
  }, [deleteState]);

  function clear() {
    for (const box of boxes()) box.checked = false;
    document
      .querySelectorAll<HTMLInputElement>("thead input[type=checkbox]")
      .forEach((b) => (b.checked = false));
    announce();
  }

  if (count === 0) return <form id={BULK_FORM_ID} ref={formRef} />;

  return (
    <form
      id={BULK_FORM_ID}
      ref={formRef}
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-xl border bg-card p-3 shadow-lg sm:inset-x-6"
    >
      <span className="text-sm font-semibold">{count} dipilih</span>

      <div className="flex items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            name="via_whatsapp"
            defaultChecked
            className="h-4 w-4 rounded border-input"
          />
          WhatsApp
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            name="via_email"
            defaultChecked
            className="h-4 w-4 rounded border-input"
          />
          Emel
        </label>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          size="sm"
          formAction={followAction}
          onClick={(e) => {
            const note = officialWhatsapp
              ? "\\n\\nWhatsApp rasmi dikenakan caj oleh Meta bagi setiap templat."
              : "";
            if (
              !confirm(
                `Hantar susulan kepada ${count} rekod yang dipilih?\\n\\nPembayar yang sudah ada bayaran berjaya akan dilangkau.${note}`
              )
            ) {
              e.preventDefault();
            }
          }}
        >
          <Busy>
            <Send /> Hantar susulan
          </Busy>
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          formAction={deleteAction}
          onClick={(e) => {
            if (
              !confirm(
                `Padam ${count} rekod yang dipilih?\\n\\nHanya rekod menunggu dan gagal dipadam. Rekod berjaya dilangkau.\\nTindakan ini tidak boleh dibatalkan.`
              )
            ) {
              e.preventDefault();
            }
          }}
        >
          <Busy>
            <Trash2 /> Padam
          </Busy>
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <X /> Kosongkan
        </Button>
      </div>
    </form>
  );
}
