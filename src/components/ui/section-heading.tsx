export function SectionHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className="text-2xl font-bold text-ink md:text-3xl">{title}</h2>
      {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
    </div>
  );
}
