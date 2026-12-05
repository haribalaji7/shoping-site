import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star, CheckCircle2, Truck, RotateCcw, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, addToCart, wishlistIds, toggleWishlist, showToast } = useStore();

  const [product, setProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiFetch<any>(`/products/${slug}`)
      .then((data) => {
        setProduct(data);
        setActiveImage(data.image_url);
        const firstAvail = data.variants?.find((v: any) => v.stock_available > 0) || data.variants?.[0];
        setSelectedVariant(firstAvail);
        setQty(1);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-zinc-400">Loading product...</div>;
  }
  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-zinc-300">Product not found.</p>
        <Link to="/catalogue" className="text-amber-400 text-sm hover:underline">Return to catalogue</Link>
      </div>
    );
  }

  const unitPrice = Number((product.price + (selectedVariant?.price_delta || 0)).toFixed(2));
  const maxStock = selectedVariant?.stock_available ?? 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const gallery = product.gallery?.length ? product.gallery : [product.image_url];

  const handleAdd = (goCheckout = false) => {
    if (!selectedVariant || maxStock <= 0) {
      showToast('Selected variant is out of stock', 'error');
      return;
    }
    addToCart({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      name: product.name,
      variantName: selectedVariant.name,
      sku: selectedVariant.sku,
      price: unitPrice,
      imageUrl: product.image_url,
      quantity: qty,
      maxStock
    });
    if (goCheckout) navigate('/cart');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRev(true);
    try {
      const created = await apiFetch(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: revRating, title: revTitle, body: revBody })
      });
      setProduct((prev: any) => ({ ...prev, reviews: [created, ...(prev.reviews || [])] }));
      setRevTitle('');
      setRevBody('');
      showToast('Review submitted', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingRev(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <Link to="/catalogue" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Catalogue
      </Link>

      {/* Two-Column Product Detail */}
      <div className="grid lg:grid-cols-2 gap-12">
        {/* Left: Gallery */}
        <div className="space-y-4">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#0B0B0F] border border-zinc-800">
            <img src={activeImage} alt={product.name} className="w-full h-full object-cover" />
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-3">
              {gallery.map((img: string) => (
                <button
                  key={img}
                  onClick={() => setActiveImage(img)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border ${activeImage === img ? 'border-amber-500' : 'border-zinc-800 opacity-60 hover:opacity-100'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info & Actions */}
        <div className="space-y-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">{product.category_name}</span>
            <h1 className="text-3xl font-bold text-white mt-1">{product.name}</h1>
            <div className="flex items-center gap-4 mt-3">
              <span className="text-2xl font-bold text-white">${unitPrice.toFixed(2)}</span>
              {product.compare_at_price && (
                <span className="text-base text-zinc-500 line-through">${product.compare_at_price.toFixed(2)}</span>
              )}
              {maxStock > 0 ? (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  In Stock ({maxStock} available)
                </span>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
                  Out of Stock
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{product.description}</p>

          {/* Variations */}
          {product.variants?.length > 0 && (
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Configuration: <span className="text-white">{selectedVariant?.name}</span>
              </label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v: any) => (
                  <button
                    key={v.id}
                    onClick={() => { setSelectedVariant(v); setQty(1); }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-all ${
                      selectedVariant?.id === v.id
                        ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    } ${v.stock_available === 0 ? 'opacity-50' : ''}`}
                  >
                    {v.name} {v.price_delta > 0 ? `(+$${v.price_delta})` : ''} {v.stock_available === 0 ? '— Sold Out' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center border border-zinc-800 rounded-lg bg-zinc-900">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-2.5 text-zinc-400 hover:text-white">-</button>
              <span className="px-3 text-sm font-semibold text-white">{qty}</span>
              <button onClick={() => setQty(Math.min(Math.max(1, maxStock), qty + 1))} className="px-3 py-2.5 text-zinc-400 hover:text-white">+</button>
            </div>

            <button
              onClick={() => handleAdd(false)}
              disabled={maxStock <= 0}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm disabled:opacity-40 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </button>

            <button
              onClick={() => handleAdd(true)}
              disabled={maxStock <= 0}
              className="px-5 py-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-sm disabled:opacity-40 transition-colors"
            >
              Buy Now
            </button>

            <button
              onClick={() => toggleWishlist(product.id, selectedVariant?.id)}
              className={`p-3 rounded-lg border transition-colors ${isWishlisted ? 'bg-amber-500/15 border-amber-500 text-amber-400' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'}`}
              aria-label="Wishlist"
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-800/80 text-xs text-zinc-400">
            <div className="flex items-center gap-2"><Truck className="w-4 h-4 text-amber-400" /> Free shipping over $150</div>
            <div className="flex items-center gap-2"><RotateCcw className="w-4 h-4 text-amber-400" /> 30-day hardware returns</div>
          </div>
        </div>
      </div>

      {/* Specifications */}
      {Object.keys(product.specs || {}).length > 0 && (
        <section className="border-t border-zinc-800 pt-10">
          <h2 className="text-xl font-bold text-white mb-6">Technical Specifications</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(product.specs).map(([k, v]) => (
              <div key={k} className="bg-[#121216] border border-zinc-800/80 rounded-lg p-4">
                <div className="text-xs text-zinc-500 uppercase tracking-wider">{k}</div>
                <div className="text-sm font-semibold text-white mt-1">{String(v)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      <section className="border-t border-zinc-800 pt-10 grid lg:grid-cols-3 gap-10">
        <div>
          <h2 className="text-xl font-bold text-white">Customer Reviews</h2>
          <p className="text-xs text-zinc-400 mt-1">
            {product.reviews?.length ? `${product.reviews.length} verified review(s)` : 'No reviews yet for this product.'}
          </p>

          {user && (
            <form onSubmit={handleReviewSubmit} className="mt-6 space-y-3 bg-[#121216] border border-zinc-800 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-white">Write a Review</h3>
              <select
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
              >
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
              </select>
              <input
                type="text"
                required
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Review headline"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
              />
              <textarea
                required
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="Share your experience..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
              />
              <button disabled={submittingRev} className="w-full py-2 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400">
                {submittingRev ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {product.reviews?.map((r: any) => (
            <div key={r.id} className="bg-[#121216] border border-zinc-800/80 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex text-amber-400">
                    {Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="w-3.5 h-3.5 fill-current" />)}
                  </div>
                  <span className="text-sm font-semibold text-white">{r.title}</span>
                </div>
                <span className="text-xs text-zinc-500">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <p className="text-sm text-zinc-300">{r.body}</p>
              <div className="flex items-center gap-2 text-xs text-zinc-500 pt-1">
                <span>{r.author_name}</span>
                {r.verified_purchase === 1 && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" /> Verified Purchase
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
