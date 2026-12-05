import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ProductCard({ product }: { product: any }) {
  const { addToCart, wishlistIds, toggleWishlist } = useStore();
  const isWishlisted = wishlistIds.includes(product.id);
  const firstAvailable = product.variants?.find((v: any) => v.stock_available > 0) || product.variants?.[0];
  const inStock = (product.total_stock ?? 0) > 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!firstAvailable || firstAvailable.stock_available <= 0) return;
    addToCart({
      productId: product.id,
      variantId: firstAvailable.id,
      slug: product.slug,
      name: product.name,
      variantName: firstAvailable.name,
      sku: firstAvailable.sku,
      price: Number((product.price + (firstAvailable.price_delta || 0)).toFixed(2)),
      imageUrl: product.image_url,
      quantity: 1,
      maxStock: firstAvailable.stock_available
    });
  };

  return (
    <div className="group bg-[#121216] border border-zinc-800/80 rounded-xl overflow-hidden hover:border-zinc-700 transition-all flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative aspect-[4/3] bg-[#0B0B0F] overflow-hidden block">
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        {product.compare_at_price && product.compare_at_price > product.price && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-amber-500 text-zinc-950 text-[11px] font-bold">
            SAVE ${(product.compare_at_price - product.price).toFixed(0)}
          </span>
        )}
        {!inStock && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[11px] font-semibold">
            OUT OF STOCK
          </span>
        )}
        <button
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product.id, firstAvailable?.id);
          }}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md border transition-colors ${
            isWishlisted
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
              : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-white'
          }`}
          aria-label="Toggle wishlist"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between text-xs text-zinc-500 mb-1">
            <span>{product.category_name}</span>
            {product.review_count > 0 && (
              <span className="flex items-center gap-1 text-amber-400">
                <Star className="w-3 h-3 fill-current" />
                {Number(product.avg_rating).toFixed(1)} ({product.review_count})
              </span>
            )}
          </div>
          <Link to={`/product/${product.slug}`} className="font-semibold text-sm text-zinc-100 hover:text-amber-400 transition-colors line-clamp-1">
            {product.name}
          </Link>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-white">${product.price.toFixed(2)}</span>
            {product.compare_at_price && (
              <span className="text-xs text-zinc-500 line-through">${product.compare_at_price.toFixed(2)}</span>
            )}
          </div>
          <button
            onClick={handleQuickAdd}
            disabled={!inStock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {inStock ? 'Add' : 'Sold Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
