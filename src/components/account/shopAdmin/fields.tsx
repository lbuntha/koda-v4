import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { useT } from "../../../lib/i18n";
import { UIButton, UIInput, UISearchInput, UISelect } from "../../ui";

/** A number saved when the box loses focus; blank clears it. */
export function NumberField({ label, value, min, max, onCommit, disabled, ariaLabel }: { label: string; value?: number; min: number; max: number; onCommit: (v: number | undefined) => void; disabled?: boolean; ariaLabel?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <UIInput
        type="number"
        inputMode="numeric"
        aria-label={ariaLabel}
        min={min}
        max={max}
        disabled={disabled}
        defaultValue={value ?? ""}
        onBlur={(e) => {
          const raw = e.currentTarget.value.trim();
          const n = Math.round(Number(raw));
          onCommit(raw === "" || !Number.isFinite(n) ? undefined : Math.min(max, Math.max(min, n)));
        }}
      />
    </label>
  );
}

/** A short text saved when the box loses focus. */
export function TextField({ label, value, onCommit, lang }: { label: string; value?: string; onCommit: (v: string) => void; lang?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <UIInput lang={lang} maxLength={40} defaultValue={value ?? ""} onBlur={(e) => onCommit(e.currentTarget.value.trim())} />
    </label>
  );
}

/** The top of an Admin → Shop page: back to the list, a title, and an optional control on the right. */
export function ShopPageTop({ title, subtitle, onBack, action }: { title: ReactNode; subtitle?: ReactNode; onBack: () => void; action?: ReactNode }) {
  const { t } = useT();
  return (
    <div className="space-y-3">
      <UIButton variant="ghost" size="sm" icon={<ArrowLeft aria-hidden />} onClick={onBack} data-testid="admin-shop-back">
        {t("admin.shop.backToShop")}
      </UIButton>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-ink">{title}</h3>
          {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

/** Search box, then sort (and an optional filter) beside it; wraps under on a phone. */
export function ShopToolbar<S extends string, F extends string = never>({
  search,
  onSearch,
  searchLabel,
  sort,
  sorts,
  onSort,
  sortLabel,
  filter,
  filters,
  onFilter,
  filterLabel,
  action,
}: {
  search: string;
  onSearch: (v: string) => void;
  searchLabel: string;
  sort: S;
  sorts: readonly S[];
  onSort: (v: S) => void;
  sortLabel: (v: S) => string;
  filter?: F;
  filters?: readonly F[];
  onFilter?: (v: F) => void;
  filterLabel?: (v: F) => string;
  action?: ReactNode;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <UISearchInput size="sm" className="min-w-40 flex-1" label={searchLabel} value={search} onChange={(e) => onSearch(e.currentTarget.value)} />
      {filters && filter !== undefined && onFilter && filterLabel ? (
        <UISelect aria-label={t("admin.shop.show")} value={filter} onChange={(e) => onFilter(e.currentTarget.value as F)} className="!w-auto !py-1.5 text-xs">
          {filters.map((f) => (
            <option key={f} value={f}>
              {filterLabel(f)}
            </option>
          ))}
        </UISelect>
      ) : null}
      <UISelect aria-label={t("admin.shop.sortBy")} value={sort} onChange={(e) => onSort(e.currentTarget.value as S)} className="!w-auto !py-1.5 text-xs">
        {sorts.map((s) => (
          <option key={s} value={s}>
            {sortLabel(s)}
          </option>
        ))}
      </UISelect>
      {action}
    </div>
  );
}

/** Shown when a search finds nothing, or a list is empty, with an optional way forward. */
export function ShopEmpty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-line bg-surface p-6 text-center">
      <p className="text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
