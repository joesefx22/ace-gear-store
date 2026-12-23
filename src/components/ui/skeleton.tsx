export function CatalogGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="layout-container py-10 animate-pulse">
      <div className="mb-8 h-10 w-48 rounded-lg bg-surface-2" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-4 lg:block">
          <div className="h-40 rounded-2xl bg-surface-2" />
          <div className="h-40 rounded-2xl bg-surface-2" />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: count }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-border bg-surface"
            >
              <div className="aspect-[4/5] bg-surface-2" />
              <div className="space-y-2.5 p-4">
                <div className="h-3 w-1/3 rounded bg-surface-2" />
                <div className="h-4 w-4/5 rounded bg-surface-2" />
                <div className="h-5 w-1/2 rounded bg-surface-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="layout-container py-10 animate-pulse">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="aspect-square w-full rounded-2xl bg-surface-2" />
        </div>
        <div className="space-y-5 lg:col-span-5">
          <div className="h-4 w-24 rounded bg-surface-2" />
          <div className="h-9 w-3/4 rounded bg-surface-2" />
          <div className="h-8 w-36 rounded bg-surface-2" />
          <div className="h-12 w-full rounded-xl bg-surface-2" />
          <div className="h-12 w-full rounded-xl bg-surface-2" />
          <div className="h-32 w-full rounded-xl bg-surface-2" />
        </div>
      </div>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="layout-container py-10 animate-pulse">
      <div className="mb-8 h-9 w-52 rounded bg-surface-2" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 lg:col-span-7">
          <div className="h-11 w-full rounded-lg bg-surface-2" />
          <div className="h-11 w-full rounded-lg bg-surface-2" />
          <div className="h-11 w-full rounded-lg bg-surface-2" />
          <div className="h-24 w-full rounded-lg bg-surface-2" />
        </div>
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 lg:col-span-5">
          <div className="h-20 w-full rounded-lg bg-surface-2" />
          <div className="h-20 w-full rounded-lg bg-surface-2" />
          <div className="h-12 w-full rounded-xl bg-surface-2" />
        </div>
      </div>
    </div>
  );
}
