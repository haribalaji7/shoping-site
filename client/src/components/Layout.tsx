import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingBag, Heart, User, Menu, X, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, cartCount, wishlistIds, settings, toast } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    navigate(`/catalogue?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100">
      {/* Announcement Bar */}
      {settings.announcement_enabled === 'true' && settings.announcement_bar && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs font-medium py-2 px-4 text-center tracking-wide">
          {settings.announcement_bar}
        </div>
      )}

      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button onClick={() => setMobileMenu(!mobileMenu)} className="lg:hidden p-2 text-zinc-400 hover:text-white" aria-label="Menu">
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded bg-amber-500 flex items-center justify-center text-zinc-950 font-black text-sm tracking-tighter">
                M
              </div>
              <span className="font-bold tracking-[0.2em] text-sm text-white group-hover:text-amber-400 transition-colors">
                MONOLITH
              </span>
            </Link>
            <nav className="hidden lg:flex items-center gap-6 text-sm text-zinc-400">
              <Link to="/catalogue" className="hover:text-white transition-colors">All Hardware</Link>
              <Link to="/catalogue?category=mechanical-keyboards" className="hover:text-white transition-colors">Keyboards</Link>
              <Link to="/catalogue?category=studio-audio" className="hover:text-white transition-colors">Studio Audio</Link>
              <Link to="/catalogue?category=desk-lighting" className="hover:text-white transition-colors">Lighting</Link>
              <Link to="/catalogue?category=everyday-carry" className="hover:text-white transition-colors">Carry</Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2 text-zinc-400 hover:text-white transition-colors"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            <Link to="/account?tab=wishlist" className="relative p-2 text-zinc-400 hover:text-white transition-colors" aria-label="Wishlist">
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-bold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link to={user ? '/account' : '/login'} className="p-2 text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5" aria-label="Account">
              <User className="w-5 h-5" />
              {user && <span className="hidden sm:inline text-xs font-medium text-zinc-300">{user.name.split(' ')[0]}</span>}
            </Link>

            {user?.role === 'admin' && (
              <Link to="/admin" className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-amber-400 border border-zinc-700">
                Admin
              </Link>
            )}

            <Link to="/cart" className="relative p-2 text-zinc-400 hover:text-white transition-colors" aria-label="Cart">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white text-zinc-950 text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Search Bar Drawer */}
        {searchOpen && (
          <div className="border-t border-zinc-800 bg-[#0d0d11] px-4 py-3">
            <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex gap-2">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mechanical keyboards, DACs, lighting, titanium..."
                className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
              />
              <button type="submit" className="px-4 py-2 bg-amber-500 text-zinc-950 font-semibold text-sm rounded-lg hover:bg-amber-400 transition-colors">
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Nav */}
        {mobileMenu && (
          <div className="lg:hidden border-t border-zinc-800 bg-[#0d0d11] px-4 py-4 space-y-3 text-sm">
            <Link to="/catalogue" onClick={() => setMobileMenu(false)} className="block text-zinc-300 hover:text-white">All Hardware</Link>
            <Link to="/catalogue?category=mechanical-keyboards" onClick={() => setMobileMenu(false)} className="block text-zinc-300 hover:text-white">Mechanical Keyboards</Link>
            <Link to="/catalogue?category=studio-audio" onClick={() => setMobileMenu(false)} className="block text-zinc-300 hover:text-white">Studio Audio</Link>
            <Link to="/catalogue?category=desk-lighting" onClick={() => setMobileMenu(false)} className="block text-zinc-300 hover:text-white">Desk Lighting</Link>
            <Link to="/catalogue?category=everyday-carry" onClick={() => setMobileMenu(false)} className="block text-zinc-300 hover:text-white">Everyday Carry</Link>
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={() => setMobileMenu(false)} className="block text-amber-400 font-medium">Admin Console</Link>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-sm font-medium shadow-2xl transition-all ${
          toast.type === 'error'
            ? 'bg-red-950/90 border-red-700 text-red-200'
            : toast.type === 'success'
            ? 'bg-emerald-950/90 border-emerald-700 text-emerald-200'
            : 'bg-zinc-900 border-zinc-700 text-zinc-100'
        }`}>
          {toast.message}
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 bg-[#060608] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-amber-500 flex items-center justify-center text-zinc-950 font-black text-xs">M</div>
              <span className="font-bold tracking-[0.2em] text-white">MONOLITH</span>
            </div>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Precision-machined workspace hardware, studio acoustics, and architectural lighting. Designed in San Francisco.
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>256-bit Encrypted Sandbox Checkout</span>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-3">Shop</h4>
            <ul className="space-y-2 text-zinc-400 text-xs">
              <li><Link to="/catalogue" className="hover:text-white">All Products</Link></li>
              <li><Link to="/catalogue?category=mechanical-keyboards" className="hover:text-white">Mechanical Keyboards</Link></li>
              <li><Link to="/catalogue?category=studio-audio" className="hover:text-white">Studio Audio</Link></li>
              <li><Link to="/catalogue?category=desk-lighting" className="hover:text-white">Desk Lighting</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-3">Support</h4>
            <ul className="space-y-2 text-zinc-400 text-xs">
              <li><Link to="/account" className="hover:text-white">Order Tracking</Link></li>
              <li><span className="text-zinc-500">Shipping: Free over $150</span></li>
              <li><span className="text-zinc-500">30-Day Hardware Returns</span></li>
              <li><span className="text-zinc-500">2-Year Limited Warranty</span></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-3">Company</h4>
            <ul className="space-y-2 text-zinc-400 text-xs">
              <li><span className="text-zinc-500">About MONOLITH</span></li>
              <li><span className="text-zinc-500">Privacy Policy</span></li>
              <li><span className="text-zinc-500">Terms of Service</span></li>
              <li><Link to="/login" className="hover:text-white">Account & Admin</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-zinc-900 py-4 px-4 text-center text-xs text-zinc-600">
          © {new Date().getFullYear()} MONOLITH Goods Inc. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
