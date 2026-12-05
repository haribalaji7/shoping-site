import { Link } from 'react-router-dom';
import { Trash2, ArrowRight, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function CartPage() {
  const { cart, updateCartQty, removeFromCart, cartSubtotal } = useStore();

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
          <ShoppingBag className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-white">Your cart is empty</h1>
        <p className="text-sm text-zinc-400">Explore our CNC-machined keyboards, studio audio, and architectural lighting.</p>
        <Link to="/catalogue" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-sm hover:bg-amber-400">
          Browse Hardware <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const shippingEstimate = cartSubtotal >= 150 ? 0 : 8;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold text-white mb-8">Shopping Cart</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.map((item) => (
            <div key={item.variantId} className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex gap-4 items-center">
              <img src={item.imageUrl} alt={item.name} className="w-24 h-20 object-cover rounded-lg bg-[#0B0B0F] shrink-0" />
              <div className="flex-1 min-w-0">
                <Link to={`/product/${item.slug}`} className="font-semibold text-white hover:text-amber-400 truncate block">
                  {item.name}
                </Link>
                <p className="text-xs text-zinc-400 mt-0.5">{item.variantName} · SKU: {item.sku}</p>
                <p className="text-sm font-semibold text-white mt-2">${item.price.toFixed(2)}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-zinc-800 rounded-lg bg-zinc-900">
                  <button onClick={() => updateCartQty(item.variantId, item.quantity - 1)} className="px-2.5 py-1 text-zinc-400 hover:text-white">-</button>
                  <span className="px-2.5 text-xs font-semibold text-white">{item.quantity}</span>
                  <button onClick={() => updateCartQty(item.variantId, item.quantity + 1)} className="px-2.5 py-1 text-zinc-400 hover:text-white">+</button>
                </div>
                <div className="w-20 text-right font-bold text-white text-sm">
                  ${(item.price * item.quantity).toFixed(2)}
                </div>
                <button onClick={() => removeFromCart(item.variantId)} className="p-2 text-zinc-500 hover:text-red-400" aria-label="Remove">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 h-fit space-y-4">
          <h2 className="text-lg font-bold text-white">Order Summary</h2>
          <div className="space-y-2 text-sm border-b border-zinc-800 pb-4">
            <div className="flex justify-between text-zinc-400">
              <span>Subtotal</span>
              <span className="text-white font-medium">${cartSubtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Standard Shipping</span>
              <span className="text-white font-medium">{shippingEstimate === 0 ? 'Free' : `$${shippingEstimate.toFixed(2)}`}</span>
            </div>
            <div className="flex justify-between text-zinc-500 text-xs">
              <span>Estimated Tax</span>
              <span>Calculated at checkout</span>
            </div>
          </div>
          <div className="flex justify-between text-base font-bold text-white">
            <span>Estimated Total</span>
            <span>${(cartSubtotal + shippingEstimate).toFixed(2)}</span>
          </div>
          <Link
            to="/checkout"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors"
          >
            Proceed to Checkout <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/catalogue" className="block text-center text-xs text-zinc-400 hover:text-white">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
