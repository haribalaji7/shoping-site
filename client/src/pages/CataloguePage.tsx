import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ProductCard } from '../components/ProductCard';

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const category = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'featured';
  const inStock = searchParams.get('inStock') === 'true';
  const maxPrice = searchParams.get('maxPrice') || '';

  useEffect(() => {
    apiFetch<any[]>('/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (search) params.set('search', search);
    if (sort) params.set('sort', sort);
    if (inStock) params.set('inStock', 'true');
    if (maxPrice) params.set('maxPrice', maxPrice);

    apiFetch<any[]>(`/products?${params.toString()}`)
      .then(setProducts)
      .finally(() => setLoading(false));
  }, [category, search, sort, inStock, maxPrice]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const clearFilters = () => setSearchParams({});

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800 pb-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Hardware Catalogue</h1>
          <p className="text-sm text-zinc-400 mt-1">
            {loading ? 'Loading...' : `${products.length} product${products.length === 1 ? '' : 's'} available`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => updateParam('search', e.target.value)}
              placeholder="Filter by keyword..."
              className="bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Filters Sidebar */}
        <aside className="space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </span>
            {(category || search || inStock || maxPrice) && (
              <button onClick={clearFilters} className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Category</h3>
            <div className="space-y-1.5 text-sm">
              <button
                onClick={() => updateParam('category', '')}
                className={`block w-full text-left px-2.5 py-1.5 rounded-md transition-colors ${!category ? 'bg-amber-500/15 text-amber-400 font-medium' : 'text-zinc-400 hover:text-white'}`}
              >
                All Categories
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => updateParam('category', c.slug)}
                  className={`block w-full text-left px-2.5 py-1.5 rounded-md transition-colors ${category === c.slug ? 'bg-amber-500/15 text-amber-400 font-medium' : 'text-zinc-400 hover:text-white'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-zinc-800/80">
            <h3 className="text-sm font-semibold text-white">Max Price</h3>
            <select
              value={maxPrice}
              onChange={(e) => updateParam('maxPrice', e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="">Any price</option>
              <option value="150">Under $150</option>
              <option value="300">Under $300</option>
              <option value="500">Under $500</option>
            </select>
          </div>

          <div className="pt-4 border-t border-zinc-800/80">
            <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : '')}
                className="rounded border-zinc-700 bg-zinc-900 text-amber-500 focus:ring-amber-500"
              />
              In stock only
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 rounded-xl bg-zinc-900/60 animate-pulse border border-zinc-800" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-12 text-center space-y-4">
              <p className="text-zinc-300 font-medium">No products match your selected filters.</p>
              <button
                onClick={clearFilters}
                className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
