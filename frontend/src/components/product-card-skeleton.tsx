export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-[3/4] skeleton rounded-sm" />
      <div className="mt-3.5 space-y-2">
        <div className="h-2.5 w-20 skeleton rounded-sm" />
        <div className="h-3.5 w-36 skeleton rounded-sm" />
        <div className="h-2.5 w-16 skeleton rounded-sm" />
      </div>
    </div>
  );
}
