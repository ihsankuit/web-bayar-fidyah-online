/**
 * The part of a donation's note that the payer wrote.
 *
 * The note also carries lines the system adds (the working of a lewat qada'
 * total, a kaffarah order's declarations). They belong in the record, and are
 * already shown on the receipt as a table, so a receipt's "Catatan" leaves them
 * out.
 */
const SYSTEM_PREFIXES = ["Lewat qada'", "Kaffarah:", "Pengakuan kaffarah:"];

export function payerNote(message: string | null | undefined): string {
  return (message ?? "")
    .split("\n")
    .filter((line) => !SYSTEM_PREFIXES.some((p) => line.startsWith(p)))
    .join("\n")
    .trim();
}
