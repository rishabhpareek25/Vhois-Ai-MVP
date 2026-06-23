import type { ReactNode } from "react";

type Props = {
  label: string;
  icon: ReactNode;
  value: string;
  ariaLabel: string;
  onChange: (value: string) => void;
  children: ReactNode;
};

export function LibFilterSelect({ label, icon, value, ariaLabel, onChange, children }: Props) {
  return (
    <label className="lib-field-select">
      <span className="lib-field-select-label">{label}</span>
      <span className="lib-select-wrap">
        {icon}
        <select
          className="lib-select lib-select-field lib-select-with-icon"
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
        >
          {children}
        </select>
      </span>
    </label>
  );
}
