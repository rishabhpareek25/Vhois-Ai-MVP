import type { ReactNode } from "react";

type Props = {
  title: string;
  number?: number;
  className?: string;
  children: ReactNode;
};

export function GeneratedMinutesSectionCard({ title, number, className = "", children }: Props) {
  return (
    <article className={`mom-output-card ${className}`}>
      <h3 className="mom-output-card-title">
        {number != null && <span className="mom-output-num">{number}.</span>}
        {title}
      </h3>
      <div className="mom-output-card-body">{children}</div>
    </article>
  );
}
