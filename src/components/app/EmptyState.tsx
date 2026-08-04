import type { ReactNode } from "react";

export function EmptyState({
  emoji,
  title,
  description,
  children,
}: {
  emoji: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="clay-inset flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="text-5xl">{emoji}</span>
      <h3 className="font-display mt-4 text-xl font-bold">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm font-medium leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  );
}
