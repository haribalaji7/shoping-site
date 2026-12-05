import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertTriangle, Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';

export function CheckoutPage() {
  const { user, cart, cartSubtotal, clearCart, showToast } = useStore();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [guestEmail, setGuestEmail] = useState('');
  const [addresses, setAddresses] = useState<any[]>([]);
  const [address, setAddress] = useState({
    full_name: user?.name || '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'United States'
  });
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard');
  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [idempotencyKey] = useState(() => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [paymentError, setPaymentError] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (user) {
      apiFetch<any[]>('/addresses').then((rows) => {
        setAddresses(rows);
        const def = rows.find((r) => r.is_default) || rows[0];
        if (def) setAddress(def);
      }).catch(() => {});
    }
  }, [user]);

  const applyPromo = async () => {
    try {
      const res = await apiFetch<{ discount: number; title: string }>('/promotions/validate', {
        method: 'POST',
        body: JSON.stringify({ code: promoCode, subtotal: cartSubtotal })
      });
      setDiscount(res.discount);
      showToast(`Applied: ${res.title}`, 'success');
    } catch (err: any) {
      setDiscount(0);
      showToast(err.message, 'error');
    }
  };

  const shippingCost = deliveryMethod === 'express' ? (cartSubtotal >= 150 ? 0 : 18) : (cartSubtotal >= 150 ? 0 : 8);
  const taxable = Math.max(0, cartSubtotal - discount);
  const taxAmount = Number((taxable * 0.08).toFixed(2));
  const finalTotal = Number((taxable + shippingCost + taxAmount).toFixed(2));

  const handleCreateOrder = async () => {
    setProcessing(true);
    setPaymentError('');
    try {
      const order = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity })),
          shippingAddress: address,
          deliveryMethod,
          promoCode: discount > 0 ? promoCode : undefined,
          guestEmail: user ? undefined : guestEmail,
          idempotencyKey
        })
      });
      setCreatedOrder(order);
      setStep(3);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleSandboxPayment = async (outcome: 'succeed' | 'fail' | 'cancel') => {
    if (!createdOrder) return;
    setProcessing(true);
    setPaymentError('');
    try {
      const res = await apiFetch('/payments/sandbox/process', {
        method: 'POST',
        body: JSON.stringify({ orderId: createdOrder.id, outcome })
      });
      if (res.payment_status === 'paid') {
        clearCart();
        setCreatedOrder((prev: any) => ({ ...prev, ...res }));
        setStep(4);
      }
    } catch (err: any) {
      setPaymentError(err.message);
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (cart.length === 0 && step !== 4) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-zinc-300">Your cart is empty.</p>
        <Link to="/catalogue" className="text-amber-400 text-sm hover:underline">Return to catalogue</Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-8">
        <h1 className="text-2xl font-bold text-white">Checkout</h1>
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
          <span className={step >= 1 ? 'text-amber-400' : ''}>1. Shipping</span>
          <span>/</span>
          <span className={step >= 2 ? 'text-amber-400' : ''}>2. Delivery</span>
          <span>/</span>
          <span className={step >= 3 ? 'text-amber-400' : ''}>3. Sandbox Payment</span>
          <span>/</span>
          <span className={step === 4 ? 'text-emerald-400' : ''}>4. Confirmed</span>
        </div>
      </div>

      {step === 4 ? (
        <div className="bg-[#121216] border border-emerald-500/30 rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
          <h2 className="text-2xl font-bold text-white">Order Confirmed</h2>
          <p className="text-sm text-zinc-400">
            Order <span className="font-mono text-white font-semibold">{createdOrder?.order_number}</span> has been placed and verified via MONOLITH Sandbox Payment.
          </p>
          <div className="pt-4 flex justify-center gap-4">
            {user && (
              <Link to="/account" className="px-5 py-2.5 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400">
                Track Order
              </Link>
            )}
            <Link to="/catalogue" className="px-5 py-2.5 rounded-lg bg-zinc-800 text-white font-semibold text-sm hover:bg-zinc-700">
              Continue Shopping
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {step === 1 && (
              <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-white">Shipping Information</h2>
                {!user && (
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Guest Email *</label>
                    <input
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}
                {addresses.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {addresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAddress(a)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-300 hover:border-amber-500"
                      >
                        Use {a.label}: {a.line1}
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-4">
                  <input placeholder="Full Name *" value={address.full_name} onChange={(e) => setAddress({ ...address, full_name: e.target.value })} className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                  <input placeholder="Address Line 1 *" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                  <input placeholder="City *" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                  <input placeholder="State *" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                  <input placeholder="Postal Code *" value={address.postal_code} onChange={(e) => setAddress({ ...address, postal_code: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                  <input placeholder="Country" value={address.country} onChange={(e) => setAddress({ ...address, country: e.target.value })} className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                </div>
                <button
                  onClick={() => {
                    if (!address.full_name || !address.line1 || !address.city || !address.postal_code || (!user && !guestEmail)) {
                      showToast('Please complete all required shipping fields', 'error');
                      return;
                    }
                    setStep(2);
                  }}
                  className="px-6 py-2.5 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400"
                >
                  Continue to Delivery
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-white">Delivery Method</h2>
                <div className="space-y-3">
                  <label className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer ${deliveryMethod === 'standard' ? 'border-amber-500 bg-amber-500/10' : 'border-zinc-800 bg-zinc-900'}`}>
                    <div className="flex items-center gap-3">
                      <input type="radio" checked={deliveryMethod === 'standard'} onChange={() => setDeliveryMethod('standard')} />
                      <div>
                        <div className="text-sm font-semibold text-white">Standard Ground (3–5 Business Days)</div>
                        <div className="text-xs text-zinc-400">Free on orders over $150</div>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-white">{cartSubtotal >= 150 ? 'Free' : '$8.00'}</span>
                  </label>
                  <label className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer ${deliveryMethod === 'express' ? 'border-amber-500 bg-amber-500/10' : 'border-zinc-800 bg-zinc-900'}`}>
                    <div className="flex items-center gap-3">
                      <input type="radio" checked={deliveryMethod === 'express'} onChange={() => setDeliveryMethod('express')} />
                      <div>
                        <div className="text-sm font-semibold text-white">Express Air (1–2 Business Days)</div>
                        <div className="text-xs text-zinc-400">Priority insured courier</div>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-white">{cartSubtotal >= 150 ? 'Free' : '$18.00'}</span>
                  </label>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={() => setStep(1)} className="px-4 py-2.5 rounded-lg bg-zinc-800 text-white text-sm">Back</button>
                  <button onClick={handleCreateOrder} disabled={processing} className="px-6 py-2.5 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400">
                    {processing ? 'Reserving Inventory...' : 'Proceed to Sandbox Payment'}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-400" /> Sandbox Payment Gateway
                  </h2>
                  <span className="text-xs px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono">
                    TEST ENVIRONMENT
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  No real payment card is collected or stored. Simulate a verified payment outcome for order <span className="font-mono text-white">{createdOrder?.order_number}</span>.
                </p>

                {paymentError && (
                  <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}

                <div className="grid sm:grid-cols-3 gap-3 pt-2">
                  <button
                    onClick={() => handleSandboxPayment('succeed')}
                    disabled={processing}
                    className="py-3 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm"
                  >
                    Simulate Success
                  </button>
                  <button
                    onClick={() => handleSandboxPayment('fail')}
                    disabled={processing}
                    className="py-3 px-4 rounded-lg bg-red-900/60 hover:bg-red-900 text-red-200 border border-red-700 font-semibold text-sm"
                  >
                    Simulate Failure
                  </button>
                  <button
                    onClick={() => handleSandboxPayment('cancel')}
                    disabled={processing}
                    className="py-3 px-4 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-sm"
                  >
                    Cancel Payment
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 h-fit space-y-4">
            <h3 className="font-bold text-white">Order Summary</h3>
            <div className="space-y-2 text-xs max-h-48 overflow-y-auto">
              {cart.map((c) => (
                <div key={c.variantId} className="flex justify-between text-zinc-300">
                  <span className="truncate pr-2">{c.quantity}× {c.name}</span>
                  <span className="font-medium text-white">${(c.price * c.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2 border-t border-zinc-800">
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Promo code (MONO15)"
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
              />
              <button onClick={applyPromo} className="px-3 py-1.5 rounded-lg bg-zinc-800 text-xs font-semibold text-white hover:bg-zinc-700">
                Apply
              </button>
            </div>

            <div className="space-y-1.5 text-sm border-t border-zinc-800 pt-3">
              <div className="flex justify-between text-zinc-400"><span>Subtotal</span><span>${cartSubtotal.toFixed(2)}</span></div>
              {discount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount</span><span>-${discount.toFixed(2)}</span></div>}
              <div className="flex justify-between text-zinc-400"><span>Shipping</span><span>{shippingCost === 0 ? 'Free' : `$${shippingCost.toFixed(2)}`}</span></div>
              <div className="flex justify-between text-zinc-400"><span>Estimated Tax (8%)</span><span>${taxAmount.toFixed(2)}</span></div>
              <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-zinc-800">
                <span>Total</span><span>${finalTotal.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Idempotent checkout protection active
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
