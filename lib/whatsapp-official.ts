import type { TemplateMessage } from "@/lib/whatsapp-templates";

/**
 * Sends approved templates from an official WhatsApp Business number through
 * Meta's WhatsApp Cloud API. Switched on by two environment variables; with
 * neither set the site keeps using the Murpati QR session, so nothing changes
 * until they are added.
 *
 *   WHATSAPP_PHONE_NUMBER_ID  the sending number's id (not the phone number)
 *   WHATSAPP_ACCESS_TOKEN     a permanent token with whatsapp_business_messaging
 *   WHATSAPP_API_VERSION      optional, defaults to v21.0
 *
 * Kept as the one place that talks to the network, so moving to another
 * gateway that offers template sending (for example Murpati's own API) means
 * changing sendOfficialTemplate and nothing else.
 */

const TIMEOUT_MS = 10_000;

export interface OfficialWhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
}

export function getOfficialWhatsApp(): OfficialWhatsAppConfig | null {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken) return null;
  return {
    phoneNumberId,
    accessToken,
    apiVersion: process.env.WHATSAPP_API_VERSION?.trim() || "v21.0",
  };
}

/** The Cloud API request body for one template message. */
export function buildTemplatePayload(to: string, msg: TemplateMessage) {
  const components: Record<string, unknown>[] = [];
  if (msg.body.length > 0) {
    components.push({
      type: "body",
      parameters: msg.body.map((text) => ({ type: "text", text })),
    });
  }
  if (msg.buttonSuffix) {
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: msg.buttonSuffix }],
    });
  }
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: msg.template.name,
      language: { code: msg.template.language },
      components,
    },
  };
}

export interface OfficialSendResult {
  ok: boolean;
  error?: string;
}

export async function sendOfficialTemplate(
  config: OfficialWhatsAppConfig,
  to: string,
  msg: TemplateMessage
): Promise<OfficialSendResult> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildTemplatePayload(to, msg)),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; code?: number };
      };
      const detail = data.error?.message ?? `HTTP ${res.status}`;
      return { ok: false, error: data.error?.code ? `${detail} (${data.error.code})` : detail };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Ralat tidak diketahui",
    };
  }
}
