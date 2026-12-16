import { useT } from "../../lib/i18n";
import { usePermissions } from "../../lib/sync";
import { KodaCharacters } from "./KodaCharacters";
import { NoAccess } from "./NoAccess";
import { TeachingLibrary } from "./TeachingLibrary";

/** Keep the existing admin link useful for deployments with a saved sidebar. */
export function KodaPage() {
  const { can } = usePermissions();
  const { t } = useT();
  if (!can("system:write")) {
    return <NoAccess title={t("teachingLibrary.title")} permission="system:write" what={t("teachingLibrary.subtitle")} />;
  }
  return (
    <div className="space-y-5">
      <TeachingLibrary />
      <KodaCharacters />
    </div>
  );
}
