import { useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { Account, Template, Message } from "@/api/whatsapp";
import { card, input, button, consent, errorText } from "./shared";
import { Field, TemplateSelect } from "./WhatsAppUi";
import { whatsappApi as api } from "@/api/whatsapp";
import SlotInputs from "./SlotInputs";
import { previewOf } from "./templateRules";
import TemplatePreview from "./TemplatePreview";

/** Send an approved template: select, fill whatever the template declares,
 *  preview the exact message, confirm consent, send. Used standalone and from
 *  inside a conversation, where the recipient is prefilled. */
export default function Single({
  account,
  templates,
  notify,
  initialDestination = "",
  initialName = "",
}: {
  account: Account;
  templates: Template[];
  notify: (s: string) => void;
  initialDestination?: string;
  initialName?: string;
}) {
  const [templateId, setTemplateId] = useState(""),
    [destination, setDestination] = useState(initialDestination),
    [name, setName] = useState(initialName),
    [values, setValues] = useState<Record<string, string>>({});
  const [consented, setConsented] = useState(false),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState<Message>();
  const attempt = useRef({ signature: "", key: "" });
  const template = templates.find((t) => t.id === templateId);
  // Only the slots this template declares are required; a template with none
  // is ready as soon as a recipient is entered.
  const missing = (template?.slot_fields || []).filter(
    (f) => !(values[f.slot] || "").trim(),
  );
  // Every reason Send cannot run, in the order a person would fix them. A
  // disabled button that explains nothing is indistinguishable from a broken
  // one, which is exactly how this looked when consent was left unticked.
  const blockers = [
    !account.ready && "This WhatsApp sender is not connected yet.",
    !template && "Choose an approved template.",
    !destination.trim() && "Enter the recipient's WhatsApp number.",
    missing.length > 0 && `Fill in ${missing.map((f) => f.label).join(", ")}.`,
    !consented && "Tick the opt-in confirmation below.",
  ].filter(Boolean) as string[];
  const ready = !blockers.length;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form
        className={`${card} space-y-4 p-5`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready) return;
          setBusy(true);
          const signature = JSON.stringify({
            templateId,
            destination,
            name,
            values,
          });
          // Retrying identical content reuses the key so a timeout cannot double-send.
          if (attempt.current.signature !== signature)
            attempt.current = { signature, key: crypto.randomUUID() };
          try {
            const message = await api.send({
              account_id: account.id,
              template_id: templateId,
              destination,
              contact_name: name,
              variables: values,
              consent_confirmed: true,
              consent_declaration: consent,
              idempotency_key: attempt.current.key,
            });
            setSent(message);
            notify("Message queued. Open Inbox to follow its delivery.");
          } catch (error) {
            notify(errorText(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="text-lg font-bold">Send a template message</h2>
        <TemplateSelect
          templates={templates}
          value={templateId}
          change={(id) => {
            setTemplateId(id);
            // Values belong to the previous template's slots; start clean.
            setValues({});
            setSent(undefined);
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="WhatsApp number">
            <input
              required
              className={input}
              placeholder="+919876543210"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </Field>
          <Field label="Contact name (optional)">
            <input
              className={input}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        </div>
        {template && (
          <SlotInputs
            account={account}
            template={template}
            values={values}
            change={(slot, value) =>
              setValues((current) => ({ ...current, [slot]: value }))
            }
          />
        )}
        <label className="flex items-start gap-2 text-xs text-[#4C5A7A] dark:text-slate-300">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={consented}
            onChange={(e) => setConsented(e.target.checked)}
          />
          {consent}
        </label>
        <button disabled={busy || !ready} className={button}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          <Send size={16} />
          Send message
        </button>
        {blockers.length > 0 && (
          <ul className="space-y-1 text-xs text-[#4C5A7A] dark:text-slate-400">
            {blockers.map((reason) => (
              <li key={reason}>· {reason}</li>
            ))}
          </ul>
        )}
        {sent && (
          <p
            role="status"
            className="text-sm text-emerald-700 dark:text-emerald-400"
          >
            Message sent to {sent.destination}. You will see it marked delivered
            and read in the conversation.
          </p>
        )}
      </form>
      <div className={`${card} p-4`}>
        {template ? (
          <TemplatePreview
            draft={previewOf(template, values)}
            templateId={template.id}
          />
        ) : (
          <p className="p-6 text-center text-sm text-[#4C5A7A] dark:text-slate-400">
            Select an approved template to preview the exact message.
          </p>
        )}
      </div>
    </div>
  );
}
