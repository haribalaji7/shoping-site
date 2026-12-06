import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Package, ShoppingCart, Users, Tag, Activity, AlertTriangle, RefreshCw, Wrench } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function AdminPage() {
  const { user, showToast } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'customers' | 'promotions' | 'analytics' | 'ops' | 'setup'>('overview');

  const [overview, setOverview] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [opsHealth, setOpsHealth] = useState<any>(null);
  const [opsMetrics, setOpsMetrics] = useState<any>(null);

  const loadData = async () => {
    try {
      const [ov, pr, or, cu, pm, an, oh, om] = await Promise.all([
        apiFetch('/admin/overview'),
        apiFetch('/products'),
        apiFetch('/admin/orders'),
        apiFetch('/admin/customers'),
        apiFetch('/admin/promotions'),
        apiFetch('/admin/analytics'),
        apiFetch('/ops/health'),
        apiFetch('/ops/metrics')
      ]);
      setOverview(ov);
      setProducts(pr);
      setOrders(or);
      setCustomers(cu);
      setPromotions(pm);
      setAnalytics(an);
      setOpsHealth(oh);
      setOpsMetrics(om);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/login');
      return;
    }
    loadData();
  }, [user, navigate]);

  const updateStock = async (variantId: string, stock: number) => {
    await apiFetch(`/admin/variants/${variantId}/stock`, {
      method: 'PUT',
      body: JSON.stringify({ stock_available: stock })
    });
    showToast('Stock updated', 'success');
    loadData();
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    await apiFetch(`/admin/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    showToast('Order status updated', 'success');
    loadData();
  };

  const triggerChaos = async (scenario: string, value?: number) => {
    await apiFetch('/ops/chaos', { method: 'POST', body: JSON.stringify({ scenario, value }) });
    showToast(`Chaos scenario: ${scenario}`, 'info');
    loadData();
  };

  const triggerRecover = async (action: string) => {
    await apiFetch('/ops/recover', { method: 'POST', body: JSON.stringify({ action }) });
    showToast(`Recovery executed: ${action}`, 'success');
    loadData();
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-400">MONOLITH Commerce</span>
          <h1 className="text-2xl font-bold text-white mt-1">Administration & Operations</h1>
        </div>
        <button onClick={loadData} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 hover:text-white">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'products', label: 'Inventory', icon: Package },
          { id: 'orders', label: 'Orders', icon: ShoppingCart },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'promotions', label: 'Promotions', icon: Tag },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
          { id: 'ops', label: 'Sentinel Ops', icon: Activity },
          { id: 'setup', label: 'Setup Guide', icon: Wrench }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === t.id ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-400">Paid Revenue</div>
              <div className="text-2xl font-bold text-white mt-1">${overview.revenue.toFixed(2)}</div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-400">Paid / Total Orders</div>
              <div className="text-2xl font-bold text-white mt-1">{overview.paidOrders} / {overview.totalOrders}</div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-400">Average Order Value</div>
              <div className="text-2xl font-bold text-white mt-1">${overview.averageOrderValue.toFixed(2)}</div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5">
              <div className="text-xs text-zinc-400">Low / Out of Stock SKUs</div>
              <div className="text-2xl font-bold text-amber-400 mt-1">{overview.lowStockCount} / {overview.outOfStockCount}</div>
            </div>
          </div>

          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6">
            <h2 className="font-bold text-white mb-4">Recent Orders</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 border-b border-zinc-800">
                  <tr>
                    <th className="py-2">Order</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Payment</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {overview.recentOrders.map((o: any) => (
                    <tr key={o.id}>
                      <td className="py-2.5 font-mono text-white">{o.order_number}</td>
                      <td className="py-2.5 text-zinc-300 uppercase text-xs">{o.status}</td>
                      <td className="py-2.5 text-xs uppercase text-emerald-400">{o.payment_status}</td>
                      <td className="py-2.5 text-right font-semibold text-white">${o.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 overflow-x-auto">
          <h2 className="font-bold text-white mb-4">Inventory & Variants</h2>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 border-b border-zinc-800">
              <tr>
                <th className="py-2">Product / Variant</th>
                <th className="py-2">SKU</th>
                <th className="py-2">Price</th>
                <th className="py-2">Available</th>
                <th className="py-2">Reserved</th>
                <th className="py-2 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {products.flatMap((p) =>
                p.variants.map((v: any) => (
                  <tr key={v.id}>
                    <td className="py-3">
                      <div className="font-medium text-white">{p.name}</div>
                      <div className="text-xs text-zinc-400">{v.name}</div>
                    </td>
                    <td className="py-3 font-mono text-xs text-zinc-400">{v.sku}</td>
                    <td className="py-3 text-white">${(p.price + v.price_delta).toFixed(2)}</td>
                    <td className={`py-3 font-semibold ${v.stock_available <= 5 ? 'text-amber-400' : 'text-emerald-400'}`}>{v.stock_available}</td>
                    <td className="py-3 text-zinc-400">{v.stock_reserved}</td>
                    <td className="py-3 text-right space-x-2">
                      <button onClick={() => updateStock(v.id, v.stock_available + 5)} className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-xs text-white">+5</button>
                      <button onClick={() => updateStock(v.id, Math.max(0, v.stock_available - 1))} className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-xs text-white">-1</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 overflow-x-auto">
          <h2 className="font-bold text-white mb-4">Order Fulfilment</h2>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 border-b border-zinc-800">
              <tr>
                <th className="py-2">Order #</th>
                <th className="py-2">Payment</th>
                <th className="py-2">Total</th>
                <th className="py-2">Fulfilment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 font-mono text-white">{o.order_number}</td>
                  <td className="py-3 text-xs uppercase text-zinc-300">{o.payment_status}</td>
                  <td className="py-3 font-semibold text-white">${o.total.toFixed(2)}</td>
                  <td className="py-3">
                    <select
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      className="bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-white"
                    >
                      {['placed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 overflow-x-auto">
          <h2 className="font-bold text-white mb-4">Customers</h2>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 border-b border-zinc-800">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Orders</th>
                <th className="py-2 text-right">Lifetime Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 text-white font-medium">{c.name}</td>
                  <td className="py-3 text-zinc-400">{c.email}</td>
                  <td className="py-3 text-zinc-300">{c.order_count}</td>
                  <td className="py-3 text-right font-semibold text-white">${Number(c.lifetime_spend).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'promotions' && (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="font-bold text-white">Active Promotions</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {promotions.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex justify-between items-center">
                <div>
                  <div className="font-mono font-bold text-amber-400">{p.code}</div>
                  <div className="text-sm text-white">{p.title}</div>
                  <div className="text-xs text-zinc-500">Uses: {p.uses_count}</div>
                </div>
                <span className="text-xs px-2 py-1 rounded bg-emerald-500/15 text-emerald-400">ACTIVE</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'analytics' && analytics && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-3">
            <h3 className="font-bold text-white">Revenue by Category (Paid)</h3>
            {analytics.byCategory.map((c: any) => (
              <div key={c.category} className="flex justify-between text-sm py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-300">{c.category}</span>
                <span className="font-semibold text-white">${Number(c.revenue).toFixed(2)} ({c.units} units)</span>
              </div>
            ))}
          </div>
          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-3">
            <h3 className="font-bold text-white">Payment Status Breakdown</h3>
            {analytics.paymentBreakdown.map((p: any) => (
              <div key={p.payment_status} className="flex justify-between text-sm py-1.5 border-b border-zinc-800/60">
                <span className="uppercase text-xs text-zinc-400">{p.payment_status}</span>
                <span className="font-semibold text-white">{p.count} orders (${Number(p.volume).toFixed(2)})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ops' && opsHealth && opsMetrics && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Overall Health</div>
              <div className={`text-xl font-bold uppercase mt-1 ${opsHealth.overall === 'healthy' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {opsHealth.overall}
              </div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Error Rate</div>
              <div className="text-xl font-bold text-white mt-1">{opsMetrics.errorRate}%</div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Avg / P95 Latency</div>
              <div className="text-xl font-bold text-white mt-1">{opsMetrics.avgLatencyMs}ms / {opsMetrics.p95LatencyMs}ms</div>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4">
              <div className="text-xs text-zinc-400">Version</div>
              <div className="text-xl font-mono font-bold text-white mt-1">{opsHealth.version}</div>
            </div>
          </div>

          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4">
            <h3 className="font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Controlled Failure & Sentinel Recovery Readiness
            </h3>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => triggerChaos('db_latency', 800)} className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-amber-300 hover:bg-zinc-800">
                Simulate DB Latency (800ms)
              </button>
              <button onClick={() => triggerChaos('payment_outage')} className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-red-300 hover:bg-zinc-800">
                Simulate Payment Outage
              </button>
              <button onClick={() => triggerChaos('degraded_version')} className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-red-300 hover:bg-zinc-800">
                Simulate Bad Deployment
              </button>
              <button onClick={() => triggerChaos('traffic_spike')} className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-amber-300 hover:bg-zinc-800">
                Simulate Traffic Spike
              </button>
              <button onClick={() => triggerRecover('scale_up')} className="px-3 py-2 rounded-lg bg-sky-500/20 border border-sky-500/40 text-xs text-sky-300 hover:bg-sky-500/30">
                Scale Up Replicas ({opsMetrics.replicas ?? 1}/{opsMetrics.maxReplicas ?? 5})
              </button>
              <button onClick={() => triggerRecover('rollback_version')} className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-300 hover:bg-emerald-500/30">
                Sentinel Rollback & Recover
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'setup' && (
        <div className="space-y-4">
          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6">
            <h2 className="font-bold text-white mb-2">Production Setup Guide</h2>
            <p className="text-xs text-zinc-400 mb-6">
              Track external service integrations, test connections, and verify production readiness. Secret keys are never displayed.
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              {[
                { id: 'database', title: 'Database (SQLite)', status: 'Connected', desc: 'Built-in node:sqlite at server/monolith.db. Ready for local & single-node use.' },
                { id: 'payment', title: 'Payment Gateway (Razorpay / Stripe)', status: 'Configuration required', desc: 'Currently in Sandbox mode. Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in server/.env.' },
                { id: 'email', title: 'Transactional Email (Resend / SMTP)', status: 'Not started', desc: 'Required for order confirmations & password resets. Add RESEND_API_KEY in server/.env.' },
                { id: 'storage', title: 'Product Image Storage', status: 'Connected', desc: 'Local studio SVG assets in client/public/images/. Optional S3/R2 for user uploads.' },
                { id: 'shipping', title: 'Shipping Integration (Shiprocket)', status: 'Not started', desc: 'Currently using flat/free threshold ($150+). Optional live courier rates.' },
                { id: 'security', title: 'Security & Secrets', status: 'Configuration required', desc: 'Set a strong JWT_SECRET and SENTINEL_API_KEY in server/.env before production.' }
              ].map((item) => (
                <div key={item.id} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white text-sm">{item.title}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                        item.status === 'Connected' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1.5">{item.desc}</p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const r = await apiFetch<{ message: string }>(`/admin/setup-test/${item.id}`, { method: 'POST' });
                        showToast(r.message, 'success');
                      } catch (err: any) {
                        showToast(err.message, 'error');
                      }
                    }}
                    className="self-start px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white"
                  >
                    Test Connection
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
