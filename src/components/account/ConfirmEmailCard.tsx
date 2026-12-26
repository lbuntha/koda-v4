import { useState } from "react";
import { MailCheck } from "lucide-react";

import { useT } from "../../lib/i18n";
import { SessionAPI, useSession } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton } from "../ui";

/**
 * On a parent's Home until they open the link in their email. The account works
 * meanwhile; the reminder is there because an unconfirmed address gets no
 * progress email, and a mistyped one could not get them back in.
 */
export function ConfirmEmailCard() {
  const { t } = useT();
  const session = useSession();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const email = session?.email;
  if (!email || session.learnerId || session.emailVerified !== false) return null;

  const send = async () => {
    setState("sending");
    try {
      await SessionAPI.resendVerification(email);
      setState("sent");
    } catch {
      setState("failed");
    }
  };

  return (
    <section className={themeSystem.card("default", "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5")}>
      <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 sm:grid">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-black text-ink">{t("account.confirm.title")}</h2>
        <p className="mt-0.5 break-words text-sm text-body" role="status">
          {t(state === "sent" ? "account.confirm.sent" : state === "failed" ? "account.error.offlineShort" : "account.confirm.body", { email })}
        </p>
      </div>
      <UIButton variant="secondary" isLoading={state === "sending"} disabled={state === "sent"} onClick={() => void send()}>
        {t("account.confirm.again")}
      </UIButton>
    </section>
  );
}
