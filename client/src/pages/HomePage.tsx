import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, RotateCcw, Headphones } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ProductCard } from '../components/ProductCard';

export function HomePage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [featured, setFeatured] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>('/categories'),
      apiFetch<any[]>('/products?featured=true')
    ])
      .then(([cats, prods]) => {
        setCategories(Array.isArray(cats) ? cats : []);
        setFeatured(Array.isArray(prods) ? prods : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-800/80 bg-gradient-to-b from-[#121218] to-[#09090b]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold tracking-wider uppercase">
              Series 02 Studio Hardware
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Precision tools for the modern workspace.
            </h1>
            <p className="text-zinc-400 text-base sm:text-lg max-w-xl leading-relaxed">
              CNC-machined 6063 aluminum keyboards, Class-A desktop acoustics, and zero-glare architectural lighting. Engineered for longevity.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/catalogue"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/product/monolith-k1-75-keyboard"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 font-semibold text-sm transition-colors"
              >
                Explore MONOLITH K1
              </Link>
            </div>
          </div>
          <div className="relative">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-zinc-800 bg-[#0B0B0F] shadow-2xl">
              <img src="/images/prod-k1.svg" alt="MONOLITH K1 75% Gasket Keyboard" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* Category Discovery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Shop by Category</h2>
            <p className="text-sm text-zinc-400 mt-1">Four focused hardware disciplines.</p>
          </div>
          <Link to="/catalogue" className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1">
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/catalogue?category=${cat.slug}`}
              className="group bg-[#121216] border border-zinc-800/80 hover:border-amber-500/50 rounded-xl overflow-hidden transition-all"
            >
              <div className="aspect-[4/3] bg-[#0B0B0F] overflow-hidden">
                <img src={cat.image_url} alt={cat.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-white group-hover:text-amber-400 transition-colors">{cat.name}</h3>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{cat.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Featured Hardware</h2>
            <p className="text-sm text-zinc-400 mt-1">Flagship instruments in stock and ready to ship.</p>
          </div>
          <Link to="/catalogue" className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1">
            Browse catalogue <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-zinc-900/60 animate-pulse border border-zinc-800" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Promotional Campaign */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-2xl bg-gradient-to-r from-[#16161d] to-[#111116] border border-zinc-800 p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Studio Upgrade Offer</span>
            <h3 className="text-2xl sm:text-3xl font-bold text-white">Save 15% on your first hardware order</h3>
            <p className="text-sm text-zinc-400">
              Apply code <code className="px-2 py-0.5 rounded bg-zinc-800 text-amber-300 font-mono">MONO15</code> at checkout on orders over $100, or <code className="px-2 py-0.5 rounded bg-zinc-800 text-amber-300 font-mono">STUDIO25</code> for $25 off orders over $250.
            </p>
          </div>
          <Link
            to="/catalogue"
            className="shrink-0 px-6 py-3 rounded-lg bg-white text-zinc-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
          >
            Shop the Offer
          </Link>
        </div>
      </section>

      {/* Trust Signals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-zinc-800/80 pt-12">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-white">Complimentary Shipping</h4>
              <p className="text-xs text-zinc-400 mt-1">Free express delivery on all orders over $150.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <RotateCcw className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-white">30-Day Returns</h4>
              <p className="text-xs text-zinc-400 mt-1">Try any MONOLITH hardware on your desk risk-free.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-white">Verified Sandbox Checkout</h4>
              <p className="text-xs text-zinc-400 mt-1">Zero raw card storage with idempotent order protection.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Headphones className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-white">2-Year Warranty</h4>
              <p className="text-xs text-zinc-400 mt-1">Direct hardware support from our San Francisco team.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
