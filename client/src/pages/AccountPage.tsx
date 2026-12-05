import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Package, MapPin, Heart, LogOut, Trash2, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function AccountPage() {
  const { user, logout, toggleWishlist, showToast } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'orders';

  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [newAddr, setNewAddr] = useState({ label: 'Home', full_name: '', line1: '', city: '', state: '', postal_code: '' });

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    apiFetch<any[]>('/orders').then(setOrders).catch(() => {});
    apiFetch<any[]>('/addresses').then(setAddresses).catch(() => {});
    apiFetch<any[]>('/wishlist').then(setWishlist).catch(() => {});
  }, [user, navigate]);

  const loadOrderDetail = async (id: string) => {
    const detail = await apiFetch(`/orders/${id}`);
    setSelectedOrder(detail);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch('/addresses', { method: 'POST', body: JSON.stringify(newAddr) });
      setAddresses((prev) => [...prev, created]);
      setNewAddr({ label: 'Home', full_name: '', line1: '', city: '', state: '', postal_code: '' });
      showToast('Address saved', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await apiFetch(`/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">{user.name}</h1>
          <p className="text-xs text-zinc-400">{user.email} · {user.role.toUpperCase()}</p>
        </div>
        <button onClick={() => { logout(); navigate('/'); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white">
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>

      <div className="flex gap-2 mb-8 border-b border-zinc-800/80 pb-3">
        {[
          { id: 'orders', label: 'Orders', icon: Package },
          { id: 'addresses', label: 'Addresses', icon: MapPin },
          { id: 'wishlist', label: 'Wishlist', icon: Heart }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSearchParams({ tab: t.id })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t.id ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white bg-zinc-900/50'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {orders.length === 0 ? (
              <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-400">
                No orders placed yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="bg-[#121216] border border-zinc-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-white">{o.order_number}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">{o.status}</span>
                      <span className={`text-xs px-2 py-0.5 rounded uppercase ${o.payment_status === 'paid' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                        {o.payment_status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">{new Date(o.created_at).toLocaleString()} · {o.items?.length || 0} item(s)</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-white">${o.total.toFixed(2)}</span>
                    <button onClick={() => loadOrderDetail(o.id)} className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white">
                      Track
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {selectedOrder && (
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 h-fit space-y-4">
              <h3 className="font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" /> {selectedOrder.order_number} Timeline
              </h3>
              <div className="space-y-3 border-l-2 border-zinc-800 pl-4 ml-1">
                {selectedOrder.events?.map((ev: any) => (
                  <div key={ev.id} className="text-xs">
                    <div className="font-semibold text-white uppercase">{ev.event_type.replace(/_/g, ' ')}</div>
                    <div className="text-zinc-400">{ev.message}</div>
                    <div className="text-zinc-600 mt-0.5">{new Date(ev.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex justify-between items-start">
                <div className="text-sm">
                  <div className="font-semibold text-white">{a.label} — {a.full_name}</div>
                  <div className="text-zinc-400 text-xs mt-1">{a.line1}, {a.city}, {a.state} {a.postal_code}</div>
                </div>
                <button onClick={() => handleDeleteAddress(a.id)} className="text-zinc-500 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddAddress} className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-3 h-fit">
            <h3 className="font-semibold text-white text-sm">Add New Address</h3>
            <input required placeholder="Label (e.g. Home, Studio)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
            <input required placeholder="Full Name" value={newAddr.full_name} onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
            <input required placeholder="Address Line 1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
              <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
              <input required placeholder="ZIP" value={newAddr.postal_code} onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
            </div>
            <button className="w-full py-2 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm">Save Address</button>
          </form>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {wishlist.length === 0 ? (
            <p className="text-sm text-zinc-400">Your wishlist is empty.</p>
          ) : (
            wishlist.map((w) => (
              <div key={w.wishlist_id} className="bg-[#121216] border border-zinc-800 rounded-xl p-4 space-y-3">
                <Link to={`/product/${w.slug}`} className="block aspect-[4/3] bg-[#0B0B0F] rounded-lg overflow-hidden">
                  <img src={w.image_url} alt={w.name} className="w-full h-full object-cover" />
                </Link>
                <div className="font-semibold text-sm text-white truncate">{w.name}</div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">${w.price.toFixed(2)}</span>
                  <button
                    onClick={async () => {
                      await toggleWishlist(w.product_id);
                      setWishlist((prev) => prev.filter((i) => i.product_id !== w.product_id));
                    }}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
