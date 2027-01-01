"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Card({
  title,
  description,
  children,
  actions,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
      {title || actions ? (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title ? (
              <h2 className="text-bone text-2xl leading-none">{title}</h2>
            ) : null}
            {description ? (
              <p className="text-ash mt-2 text-[0.88rem]">{description}</p>
            ) : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const controlClass =
  "border-bone/12 bg-coal/60 text-bone placeholder:text-ash/75 focus:border-brand w-full rounded-xl border px-4 outline-none transition-colors";

export function AdminField({
  label,
  id,
  error,
  hint,
  className,
  ...props
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-bone mb-1.5 block text-sm font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(controlClass, "h-11", error && "border-brand")}
        {...props}
      />
      {hint && !error ? (
        <p className="text-ash/70 mt-1 text-[0.78rem]">{hint}</p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-brand-text mt-1 text-[0.8rem]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AdminTextarea({
  label,
  id,
  rows = 3,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  id: string;
  rows?: number;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-bone mb-1.5 block text-sm font-bold">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={cn(controlClass, "resize-none py-3")}
      />
    </div>
  );
}

export function AdminSelect({
  label,
  id,
  children,
  ...props
}: {
  label: string;
  id: string;
  children: ReactNode;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="text-bone mb-1.5 block text-sm font-bold">
        {label}
      </label>
      <select id={id} className={cn(controlClass, "h-11")} {...props}>
        {children}
      </select>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}) {
  return (
    <label className="border-bone/12 hover:border-bone/25 flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-brand mt-0.5 h-4 w-4 shrink-0"
      />
      <span>
        <span className="text-bone block font-semibold">{label}</span>
        {description ? (
          <span className="text-ash mt-0.5 block text-[0.82rem]">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

export function StatusMessage({
  state,
}: {
  state: { ok: boolean; message?: string; error?: string } | null;
}) {
  if (!state) return null;
  const text = state.ok ? (state.message ?? "נשמר") : state.error;
  if (!text) return null;

  return (
    <p
      role="status"
      className={cn(
        "rounded-xl border px-4 py-2.5 text-[0.88rem] font-semibold",
        state.ok
          ? "border-smoke-gold/40 bg-smoke-gold/10 text-bone"
          : "border-brand/50 bg-brand-dark/10 text-bone",
      )}
    >
      {text}
    </p>
  );
}
