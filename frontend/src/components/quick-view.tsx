import { Link } from "@tanstack/react-router";
import { X, Check, ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { categoriesForProduct, formatZAR, priceAfterDiscount, type Product } from "@/lib/mock-data";
import { useCart } from "@/lib/cart-store";

export function QuickView({
  product,
  open,
  onClose,
}: {
  product: Product;
  open: boolean;
  onClose: () => void;
}) {
  const { add } = useCart();
  const [size, setSize] = useState<string | undefined>(
    product.sizes.length === 1 ? product.sizes[0] : undefined,
  );
  const [color, setColor] = useState<string | undefined>(product.colors[0]?.name);
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const [sizeErr, setSizeErr] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const requiresSize = product.sizes.length > 1;
  const outOfStock = product.stock === 0;
  const canAdd = !outOfStock && (!requiresSize || !!size);
  const discounted = priceAfterDiscount(product);
  const hasDiscount = product.discountPct && product.discountPct > 0;

  const submit = () => {
    if (pending || outOfStock) return;
    if (requiresSize && !size) {
      setSizeErr(true);
      return;
    }
    setSizeErr(false);
    setPending(true);
    add(product.id, { qty: 1, size, color });
    setTimeout(() => {
      setPending(false);
      setAdded(true);
      setTimeout(onClose, 900);
    }, 250);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.name}`}
      onClick={onClose}
    >
      <div
        className="modal-panel relative grid w-full max-w-3xl overflow-hidden bg-background shadow-2xl md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center bg-background/90 backdrop-blur-sm border border-border rounded-sm text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image */}
        <div className="aspect-[3/4] bg-muted">
          <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
        </div>

        {/* Details */}
        <div className="flex flex-col p-6 md:p-8 max-h-[70vh] md:max-h-none overflow-y-auto">
          {/* Brand + category */}
          <div className="eyebrow mb-2 text-primary">
            {product.brand} · {categoriesForProduct(product).join(", ")}
          </div>

          {/* Name */}
          <h3 className="font-display text-2xl leading-tight">{product.name}</h3>

          {/* Price */}
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-xl font-medium">{formatZAR(discounted)}</span>
            {hasDiscount && (
              <>
                <span className="text-sm text-muted-foreground line-through">
                  {formatZAR(product.price)}
                </span>
                <span className="badge badge-accent text-ink">−{product.discountPct}%</span>
              </>
            )}
          </div>

          {/* Colour */}
          {product.colors.length > 0 && (
            <div className="mt-6">
              <div className="eyebrow mb-3">
                Colour
                {color && (
                  <span className="ml-2 normal-case text-foreground tracking-normal font-sans">
                    · {color}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setColor(c.name)}
                    aria-label={c.name}
                    className={`flex items-center gap-2 border px-2.5 py-1.5 text-[11px] uppercase tracking-widest transition-colors ${
                      color === c.name
                        ? "border-primary text-primary"
                        : "border-border hover:border-foreground/50"
                    }`}
                  >
                    <span
                      className="inline-block h-3 w-3 rounded-full border border-border"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                    {color === c.name && <Check className="h-3 w-3" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size */}
          <div className="mt-6">
            <div className="eyebrow mb-3">
              Size{requiresSize && <span className="ml-1 text-destructive">*</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSize(s);
                    setSizeErr(false);
                  }}
                  className={`border px-3.5 py-2 text-[11px] uppercase tracking-widest transition-all ${
                    size === s
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-foreground/50"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            {sizeErr && <p className="mt-2 text-[11px] text-destructive">Please select a size.</p>}
          </div>

          {/* Actions */}
          <div className="mt-auto pt-6 flex gap-2.5">
            <button
              onClick={submit}
              disabled={pending || added || outOfStock}
              className={`flex-1 py-3.5 text-[11px] tracking-[0.18em] uppercase font-medium transition-all ${
                added
                  ? "bg-primary/80 text-primary-foreground cursor-default"
                  : outOfStock
                    ? "bg-muted text-muted-foreground cursor-not-allowed"
                    : "bg-primary text-primary-foreground hover:opacity-88 disabled:opacity-50 disabled:cursor-not-allowed"
              }`}
            >
              {added ? "✓ Added to bag" : pending ? "Adding…" : outOfStock ? "Sold out" : "Add to bag"}
            </button>
            <Link
              to="/product/$id"
              params={{ id: product.id }}
              onClick={onClose}
              className="btn-outline px-4 py-3.5 shrink-0"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span className="sr-only md:not-sr-only">Details</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
