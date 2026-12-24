import type { ReactNode } from "react";
import { motion } from "framer-motion";

export function Panel({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return <Tag className={`panel ${className}`}>{children}</Tag>;
}

export function Field({
  label,
  hint,
  required,
  children,
  error,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  error?: string;
}) {
  return (
    <label className="block">
      <span className="field-label">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs text-muted">{hint}</span>
      )}
      {error && <span className="mt-1 block text-xs font-semibold text-danger">{error}</span>}
    </label>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "seal" | "warn" | "danger" | "neutral";
  children: ReactNode;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="label-xs">{children}</p>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-2 text-3xl leading-tight sm:text-[2.4rem]">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({
  icon,
  title,
  hint,
  action,
  image,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
  image?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      {image ? (
        <img
          src={image}
          alt=""
          className="mb-1 h-40 w-40 rounded-full object-cover opacity-90 grayscale-[0.15]"
          style={{ maskImage: "radial-gradient(circle at 50% 45%, #000 55%, transparent 78%)" }}
        />
      ) : (
        <span className="text-muted">{icon}</span>
      )}
      <h3 className="text-lg">{title}</h3>
      {hint && <p className="max-w-md text-sm text-muted">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "جارٍ التحميل" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-14 text-sm text-muted">
      <span
        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line"
        style={{ borderTopColor: "var(--seal)" }}
        aria-hidden
      />
      {label}
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 px-1 py-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-4 animate-pulse rounded-sm bg-surface2"
          style={{ width: `${92 - i * 12}%` }}
        />
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  width = "34rem",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-[#071a33]/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="panel relative z-10 max-h-[92vh] w-full overflow-y-auto p-5 sm:p-6"
        style={{ maxWidth: width }}
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-line pb-3">
          <div>
            {eyebrow && <p className="label-xs">{eyebrow}</p>}
            <h2 className="mt-1 text-2xl">{title}</h2>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-sm" aria-label="إغلاق">
            إغلاق
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function Stat({ value, label, tone }: { value: string | number; label: string; tone?: string }) {
  return (
    <div className="border-r-2 pr-4" style={{ borderColor: tone ?? "var(--seal)" }}>
      <div
        className="tnum text-4xl font-bold leading-none"
        style={{ fontFamily: "var(--font-display)", color: tone ?? "var(--ink)" }}
      >
        {value}
      </div>
      <div className="label-xs mt-2">{label}</div>
    </div>
  );
}

export function ErrorNote({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-sm border px-3 py-2.5 text-sm font-medium"
      style={{
        borderColor: "color-mix(in srgb, var(--danger) 35%, transparent)",
        background: "var(--danger-soft)",
        color: "var(--danger)",
      }}
      role="alert"
    >
      <p className="min-w-0 flex-1">{children}</p>
      {onRetry && (
        <button className="btn btn-sm btn-outline shrink-0" onClick={onRetry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}
