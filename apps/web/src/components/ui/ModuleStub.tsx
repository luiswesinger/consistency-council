interface ModuleStubProps {
  title: string;
  owner: string;
  description: string;
}

export function ModuleStub({ title, owner, description }: ModuleStubProps) {
  return (
    <section className="glass-surface rounded-2xl p-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#eef2f6]">{title}</h2>
        <span className="rounded-md border border-white/10 bg-[#161d26] px-2.5 py-0.5 font-mono text-xs text-[#38bdf8]">
          {owner}
        </span>
      </div>
      <p className="text-sm text-[#7d8b9e]">{description}</p>
    </section>
  );
}
