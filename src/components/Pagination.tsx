import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useT } from "../i18n";

interface Props {
  total: number;
  page: number;
  pageSize: number;
  onChange: (page: number, pageSize: number) => void;
}

const PAGE_SIZES = [20, 50, 100];

export function Pagination({ total, page, pageSize, onChange }: Props) {
  const { t } = useT();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const btnClass = (disabled?: boolean) =>
    `inline-flex items-center justify-center px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
      disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
    }`;

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div
      className="flex items-center justify-between px-4 py-2 border-t text-xs"
      style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
        color: "var(--text-secondary)",
      }}
    >
      <span>{t.pageOf(page, totalPages)}</span>

      <div className="flex items-center gap-1">
        <button
          className={btnClass(page <= 1)}
          disabled={page <= 1}
          onClick={() => onChange(page - 1, pageSize)}
          style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
        >
          <CaretLeft size={12} weight="bold" />
        </button>

        {start > 1 && (
          <>
            <button
              className={btnClass()}
              onClick={() => onChange(1, pageSize)}
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              1
            </button>
            {start > 2 && <span className="px-1">…</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            className={btnClass()}
            onClick={() => onChange(p, pageSize)}
            style={{
              background: p === page ? "var(--accent)" : "var(--bg-hover)",
              color: p === page ? "var(--text-on-accent)" : "var(--text-primary)",
            }}
          >
            {p}
          </button>
        ))}

        {end < totalPages && (
          <>
            {end < totalPages - 1 && <span className="px-1">…</span>}
            <button
              className={btnClass()}
              onClick={() => onChange(totalPages, pageSize)}
              style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          className={btnClass(page >= totalPages)}
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1, pageSize)}
          style={{ background: "var(--bg-hover)", color: "var(--text-primary)" }}
        >
          <CaretRight size={12} weight="bold" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={pageSize}
          onChange={(e) => onChange(1, Number(e.target.value))}
          className="px-2 py-1 rounded text-xs outline-none"
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
          }}
        >
          {PAGE_SIZES.map((s) => (
            <option key={s} value={s}>
              {s} {t.pageSize}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
