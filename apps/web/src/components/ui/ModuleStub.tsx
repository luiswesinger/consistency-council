interface ModuleStubProps {
  title: string;
  owner: string;
  description: string;
}

export function ModuleStub({ title, owner, description }: ModuleStubProps) {
  return (
    <section className="glass-surface rounded-2xl p-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-text">{title}</h2>
        <span className="rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-xs text-accent">
          {owner}
        </span>
      </div>
      <p className="text-sm text-muted">{description}</p>
    </section>
  );
}
