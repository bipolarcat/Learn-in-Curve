type V4PlaceholderProps = {
  title: string;
  body: string;
};

/** Phase 0 stub for destinations filled in later phases. */
export function V4Placeholder({ title, body }: V4PlaceholderProps) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="font-[family-name:var(--v4-font-display)] text-3xl font-extrabold tracking-tight text-[color:var(--v4-ink)]">
        {title}
      </h1>
      <p className="mt-3 text-base text-[color:var(--v4-ink-secondary)]">
        {body}
      </p>
    </div>
  );
}
