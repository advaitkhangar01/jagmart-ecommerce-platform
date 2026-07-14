'use client';

import React, { useState, useEffect } from 'react';
import { useStore, CartItem, Store, OrderSim, LedgerEntrySim } from '../store/useStore';
import { 
  ShoppingBag, 
  Truck, 
  ClipboardCheck, 
  Briefcase, 
  ShieldAlert, 
  Plus, 
  Minus, 
  Trash2, 
  DollarSign, 
  TrendingUp, 
  Layers, 
  PackageCheck,
  CheckCircle,
  Clock,
  Sparkles,
  Users
} from 'lucide-react';
import Image from 'next/image';

const mockCatalog = [
  { sku: 'SKU-APPLE-100', title: 'Fresh Fuji Apples', price: 2.99, category: 'Fruits', image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=200&q=80' },
  { sku: 'SKU-MILK-200', title: 'Organic Whole Milk', price: 3.49, category: 'Dairy & Eggs', image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=200&q=80' },
  { sku: 'SKU-BREAD-300', title: 'Whole Wheat Sourdough', price: 4.19, category: 'Bakery', image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=200&q=80' },
];

export default function Home() {
  const {
    stores,
    activeStoreId,
    activeRole,
    couponCode,
    cart,
    simulatedOrders,
    simulatedLedger,
    setActiveStore,
    setActiveRole,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    setCoupon,
    addSimOrder,
    updateSimOrderStatus,
    addSimLedgerEntry
  } = useStore();

  const [deliveryAddress, setDeliveryAddress] = useState('12, Orchard Lane, Sector 4, New Delhi');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeTab, setActiveTab] = useState<'storefront' | 'orders' | 'operations' | 'ledger'>('storefront');

  // Local state for forms
  const [poSupplier, setPoSupplier] = useState('Fresh Farms Ltd');
  const [poSku, setPoSku] = useState('SKU-APPLE-100');
  const [poQty, setPoQty] = useState(20);
  const [poCost, setPoCost] = useState(1.50);

  const [auditSku, setAuditSku] = useState('SKU-APPLE-100');
  const [auditQty, setAuditQty] = useState(50);

  const [inputOtp, setInputOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  const currentStore = stores.find((s) => s.id === activeStoreId) || stores[0];

  // Derive stock levels from simulated ledger
  const getSkuStock = (sku: string) => {
    const totalAdded = simulatedLedger
      .filter((l) => l.storeId === activeStoreId && l.sku === sku)
      .reduce((sum, item) => sum + item.quantity, 0);
    return Math.max(0, totalAdded);
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;

    // Verify stock
    const outOfStockItems = cart.filter((item) => getSkuStock(item.sku) < item.quantity);
    if (outOfStockItems.length > 0) {
      alert(`Checkout failed: Insufficient stock for ${outOfStockItems.map(i => i.title).join(', ')}`);
      return;
    }

    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discount = 0;
    
    // Process coupons in resolver style
    if (couponCode.toUpperCase() === 'JAG30') {
      discount = total * 0.3;
    } else if (couponCode.toUpperCase() === 'FLAT50') {
      discount = Math.min(total, 50);
    }

    const final = total - discount;
    const orderId = `ord-${Math.floor(100000 + Math.random() * 900000)}`;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // 1. Create order
    const newOrder: OrderSim = {
      id: orderId,
      customerId: 'cust-101',
      storeId: activeStoreId,
      storeName: currentStore.name,
      items: cart.map((i) => ({ sku: i.sku, title: i.title, quantity: i.quantity, price: i.price })),
      totalCost: Number(total.toFixed(2)),
      discountCost: Number(discount.toFixed(2)),
      finalCost: Number(final.toFixed(2)),
      status: 'CONFIRMED', // Immediately paid in mock workflow
      deliveryAddress,
      otp,
      createdAt: new Date().toISOString()
    };

    addSimOrder(newOrder);

    // 2. Commit stock deduction to append-only ledger immediately
    cart.forEach((item) => {
      addSimLedgerEntry({
        storeId: activeStoreId,
        sku: item.sku,
        quantity: -item.quantity,
        reason: 'SALE',
        referenceId: orderId
      });
    });

    clearCart();
    setActiveTab('orders');
  };

  const handleProcurement = (e: React.FormEvent) => {
    e.preventDefault();
    // Receipt PO, adds stock to ledger
    addSimLedgerEntry({
      storeId: activeStoreId,
      sku: poSku,
      quantity: Number(poQty),
      reason: 'GOODS_RECEIPT',
      referenceId: `PO-${Math.random().toString(36).substring(2, 7).toUpperCase()}`
    });
    alert(`Procured and received ${poQty} units of ${poSku}. Stock updated in append-only ledger.`);
  };

  const handleAuditAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    const currentVal = getSkuStock(auditSku);
    const variance = auditQty - currentVal;

    if (variance === 0) {
      alert('Observed quantity matches ledger. No adjustment written.');
      return;
    }

    addSimLedgerEntry({
      storeId: activeStoreId,
      sku: auditSku,
      quantity: variance,
      reason: 'AUDIT_ADJUSTMENT',
      referenceId: 'MANUAL_AUDIT_CYCLE'
    });

    alert(`Cycle count variance of ${variance} units logged as an adjustment entry in the ledger.`);
  };

  const handleOtpVerify = (orderId: string, correctOtp: string) => {
    if (inputOtp === correctOtp) {
      updateSimOrderStatus(orderId, 'DELIVERED');
      setInputOtp('');
      setOtpError('');
      alert('OTP Verified! Delivery Handover Completed successfully.');
    } else {
      setOtpError('Invalid OTP. Please check with the customer.');
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-900 text-slate-100 antialiased min-h-screen">
      {/* Top Workflow Control Panel (Developer Seam) */}
      <div className="bg-gradient-to-r from-violet-900 to-indigo-950 px-6 py-4 shadow-xl border-b border-violet-800">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-violet-600 p-2 rounded-xl text-white font-bold tracking-wider flex items-center gap-1 shadow-inner">
              <Sparkles className="w-5 h-5 text-yellow-300" />
              <span>JAGMART</span>
            </div>
            <div className="text-xs text-violet-300 font-mono">
              Hyperlocal Commerce OS v1.0.0
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-900/60 p-1.5 rounded-2xl border border-violet-700/50">
            <span className="text-xs text-violet-300 font-bold px-2 py-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              SWITCH VIEW ROLE:
            </span>
            {(['CUSTOMER', 'DARK_STORE_STAFF', 'DELIVERY_PARTNER', 'PROCUREMENT_OFFICER', 'STORE_MANAGER'] as const).map((role) => (
              <button
                key={role}
                onClick={() => {
                  setActiveRole(role);
                  if (role === 'CUSTOMER') setActiveTab('storefront');
                  else if (role === 'STORE_MANAGER') setActiveTab('ledger');
                  else setActiveTab('operations');
                }}
                className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all duration-200 ${
                  activeRole === role
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {role.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8 flex-1 w-full grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Left Side: Sidebar Controls */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass p-6 rounded-3xl shadow-xl flex flex-col gap-4">
            <h2 className="text-lg font-bold text-violet-400 flex items-center gap-2">
              <Layers className="w-5 h-5" />
              Store Selector
            </h2>
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-bold">ACTIVE DARK STORE</label>
              <select
                value={activeStoreId}
                onChange={(e) => setActiveStore(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="text-xs text-slate-400 border-t border-slate-700/50 pt-3">
              <p className="font-bold text-slate-300">Coverage Radius</p>
              <p>5 km around dark-store coordinates (Resolved via Google Maps Matrix stubs)</p>
            </div>
          </div>

          {/* Navigation tabs */}
          <div className="flex flex-col gap-1 bg-slate-950/40 p-2 rounded-2xl border border-slate-800">
            <button
              onClick={() => setActiveTab('storefront')}
              className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 font-semibold text-sm transition-all ${
                activeTab === 'storefront' ? 'bg-violet-600/20 text-violet-300 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-slate-800/40'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              Customer Storefront
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 font-semibold text-sm transition-all ${
                activeTab === 'orders' ? 'bg-violet-600/20 text-violet-300 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-slate-800/40'
              }`}
            >
              <Clock className="w-4 h-4" />
              Order Status History
            </button>
            {activeRole !== 'CUSTOMER' && (
              <button
                onClick={() => setActiveTab('operations')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 font-semibold text-sm transition-all ${
                  activeTab === 'operations' ? 'bg-violet-600/20 text-violet-300 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-slate-800/40'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                Operations Dashboard
              </button>
            )}
            <button
              onClick={() => setActiveTab('ledger')}
              className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 font-semibold text-sm transition-all ${
                activeTab === 'ledger' ? 'bg-violet-600/20 text-violet-300 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-slate-800/40'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              Immutable Stock Ledger
            </button>
          </div>
        </div>

        {/* Right Side: Primary Dynamic Content Area */}
        <div className="lg:col-span-3 space-y-8">
          
          {/* TAB 1: Storefront Browse */}
          {activeTab === 'storefront' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Product Catalog Grid */}
              <div className="md:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                    Browse Catalog
                  </h1>
                  <span className="bg-slate-800 text-xs px-3 py-1 rounded-full text-slate-400 border border-slate-700">
                    {mockCatalog.length} SKU items available
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {mockCatalog.map((product) => {
                    const stock = getSkuStock(product.sku);
                    return (
                      <div key={product.sku} className="bg-slate-950/40 border border-slate-800/80 rounded-3xl p-5 hover:border-violet-600/60 transition-all duration-300 flex flex-col gap-4">
                        <div className="relative h-32 w-full rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center">
                          {/* Fallback image check */}
                          <img
                            src={product.image}
                            alt={product.title}
                            className="object-cover h-full w-full opacity-80 hover:opacity-100 transition-opacity"
                          />
                          <span className={`absolute top-3 right-3 text-[10px] font-bold px-2 py-1 rounded-lg ${
                            stock > 0 ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/40' : 'bg-rose-950/80 text-rose-300 border border-rose-800/40'
                          }`}>
                            {stock > 0 ? `${stock} In Stock` : 'Out of Stock'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-violet-400 font-bold tracking-wider uppercase">{product.category}</span>
                          <h3 className="text-base font-bold text-slate-100">{product.title}</h3>
                          <p className="text-xs text-slate-500 font-mono">{product.sku}</p>
                        </div>

                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/50">
                          <span className="text-lg font-bold text-emerald-400">${product.price}</span>
                          <button
                            disabled={stock <= 0}
                            onClick={() => addToCart(product)}
                            className="bg-violet-600 hover:bg-violet-500 text-white disabled:bg-slate-800 disabled:text-slate-600 text-xs font-bold px-4 py-2 rounded-xl transition-all duration-200"
                          >
                            Add to Cart
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sidebar Cart Column */}
              <div className="md:col-span-1">
                <div className="glass p-6 rounded-3xl sticky top-6 space-y-6">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5" />
                    Checkout Cart
                  </h2>

                  {cart.length === 0 ? (
                    <div className="py-12 text-center text-slate-500 text-sm">
                      Your cart is empty. Add products to get started.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                        {cart.map((item) => (
                          <div key={item.sku} className="flex items-center justify-between text-sm bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                            <div>
                              <p className="font-bold text-slate-200">{item.title}</p>
                              <p className="text-xs text-emerald-400 font-bold">${item.price}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => updateCartQuantity(item.sku, item.quantity - 1)}
                                className="bg-slate-800 hover:bg-slate-700 p-1 rounded-lg"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-mono font-bold text-sm w-4 text-center">{item.quantity}</span>
                              <button
                                onClick={() => updateCartQuantity(item.sku, item.quantity + 1)}
                                className="bg-slate-800 hover:bg-slate-700 p-1 rounded-lg"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Coupon selector */}
                      <div className="pt-2">
                        <label className="text-[10px] text-slate-400 font-bold">APPLY PROMOTION CODE</label>
                        <div className="flex gap-2 mt-1">
                          <input
                            type="text"
                            placeholder="e.g. JAG30"
                            value={couponCode}
                            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none flex-1 font-mono uppercase"
                          />
                        </div>
                        <span className="text-[9px] text-slate-500 block mt-1">Try coupon "JAG30" for 30% discount.</span>
                      </div>

                      {/* Summary prices */}
                      <div className="space-y-2 border-t border-slate-800 pt-4 text-xs font-semibold text-slate-400">
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <span className="text-slate-200 font-mono">${cart.reduce((sum, i) => sum + i.price * i.quantity, 0).toFixed(2)}</span>
                        </div>
                        {couponCode.toUpperCase() === 'JAG30' && (
                          <div className="flex justify-between text-violet-400">
                            <span>Promo Discount (30%)</span>
                            <span className="font-mono">-${(cart.reduce((sum, i) => sum + i.price * i.quantity, 0) * 0.3).toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-bold text-white border-t border-slate-850 pt-2">
                          <span>Total to Pay</span>
                          <span className="text-emerald-400 font-mono">
                            ${(
                              cart.reduce((sum, i) => sum + i.price * i.quantity, 0) -
                              (couponCode.toUpperCase() === 'JAG30' ? cart.reduce((sum, i) => sum + i.price * i.quantity, 0) * 0.3 : 0)
                            ).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Delivery Address */}
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 font-bold">DELIVERY DESTINATION</label>
                        <textarea
                          rows={2}
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full bg-slate-850 border border-slate-700 rounded-xl px-2.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-violet-600"
                        />
                      </div>

                      <button
                        onClick={handleCheckout}
                        className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-3 rounded-xl text-xs tracking-wider transition-all duration-300 shadow-lg shadow-violet-900/30 flex items-center justify-center gap-2"
                      >
                        <PackageCheck className="w-4 h-4" />
                        PLACE ORDER (RESERVE STOCK)
                      </button>
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: Order List & Tracking */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-white">Order Tracking</h1>
              {simulatedOrders.length === 0 ? (
                <div className="bg-slate-950/20 border border-slate-800 rounded-3xl p-12 text-center text-slate-500 text-sm">
                  No active orders placed yet. Switch to the Storefront tab to buy items.
                </div>
              ) : (
                <div className="space-y-6">
                  {simulatedOrders.map((order) => (
                    <div key={order.id} className="bg-slate-950/40 border border-slate-850 rounded-3xl p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-850 pb-4">
                        <div>
                          <span className="text-xs text-slate-500 font-mono">ORDER ID: {order.id}</span>
                          <h4 className="text-sm font-bold text-slate-300">Placed on {new Date(order.createdAt).toLocaleTimeString()}</h4>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${
                            order.status === 'DELIVERED' 
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/30'
                              : 'bg-violet-950 text-violet-400 border border-violet-800/30'
                          }`}>
                            Status: {order.status}
                          </span>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="space-y-2">
                        {order.items.map((i) => (
                          <div key={i.sku} className="flex justify-between text-sm font-semibold">
                            <span className="text-slate-400">{i.title} <span className="font-mono text-xs">x{i.quantity}</span></span>
                            <span className="text-slate-200 font-mono">${(i.price * i.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>

                      {/* Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/40 p-4 rounded-2xl border border-slate-850/60 text-xs">
                        <div>
                          <p className="text-slate-500 font-bold">SHIPPING ADDRESS</p>
                          <p className="text-slate-300 mt-1">{order.deliveryAddress}</p>
                        </div>
                        <div className="flex flex-col justify-between">
                          <div>
                            <p className="text-slate-500 font-bold">TOTAL COST</p>
                            <p className="text-emerald-400 text-lg font-bold font-mono">${order.finalCost}</p>
                          </div>
                          {order.status !== 'DELIVERED' && (
                            <div className="mt-2 bg-yellow-950/40 border border-yellow-800/20 px-3 py-1.5 rounded-xl text-yellow-400 font-mono font-bold flex items-center justify-between">
                              <span>HANDOVER OTP:</span>
                              <span className="text-base tracking-widest">{order.otp}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Operations Dashboards */}
          {activeTab === 'operations' && (
            <div className="space-y-8">
              
              {/* PICKER/PACKER VIEW */}
              {activeRole === 'DARK_STORE_STAFF' && (
                <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-6">
                  <div className="flex items-center gap-2 border-b border-slate-850 pb-4">
                    <ClipboardCheck className="w-6 h-6 text-violet-400" />
                    <div>
                      <h2 className="text-lg font-bold text-white">Dark Store Picker Operations</h2>
                      <p className="text-xs text-slate-500">Pick list and packaging dispatch control</p>
                    </div>
                  </div>

                  {simulatedOrders.filter((o) => o.status === 'CONFIRMED').length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">No paid orders waiting to be picked/packed.</p>
                  ) : (
                    <div className="space-y-4">
                      {simulatedOrders.filter((o) => o.status === 'CONFIRMED').map((o) => (
                        <div key={o.id} className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                          <div>
                            <p className="text-xs text-slate-500 font-mono">ORDER: {o.id}</p>
                            <div className="space-y-1 mt-1 text-xs">
                              {o.items.map((it) => (
                                <p key={it.sku} className="font-semibold text-slate-300">
                                  📦 {it.title} — Qty: {it.quantity} (SKU: {it.sku})
                                </p>
                              ))}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              updateSimOrderStatus(o.id, 'READY');
                              alert(`Order ${o.id} marked as READY. Transformed to dispatch state machine.`);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-xl"
                          >
                            Mark Picked & Packed (Ready)
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* DELIVERY PARTNER VIEW */}
              {activeRole === 'DELIVERY_PARTNER' && (
                <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-6">
                  <div className="flex items-center gap-2 border-b border-slate-850 pb-4">
                    <Truck className="w-6 h-6 text-violet-400" />
                    <div>
                      <h2 className="text-lg font-bold text-white">Delivery Partner Operations</h2>
                      <p className="text-xs text-slate-500">Route tracking, location confirmation, and customer OTP checks</p>
                    </div>
                  </div>

                  {simulatedOrders.filter((o) => o.status === 'READY' || o.status === 'DISPATCHED').length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">No orders ready for dispatch or in delivery routes.</p>
                  ) : (
                    <div className="space-y-4">
                      {simulatedOrders.filter((o) => o.status === 'READY' || o.status === 'DISPATCHED').map((o) => (
                        <div key={o.id} className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl space-y-4">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-mono text-slate-500">JOB FOR ORDER: {o.id}</span>
                            <span className="bg-yellow-950 text-yellow-400 font-bold px-2 py-0.5 rounded border border-yellow-800/30">
                              {o.status}
                            </span>
                          </div>

                          <div className="text-xs space-y-1">
                            <p><span className="text-slate-400">Address:</span> {o.deliveryAddress}</p>
                            <p><span className="text-slate-400">Total Items:</span> {o.items.reduce((s, i) => s + i.quantity, 0)} items</p>
                          </div>

                          <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 border-t border-slate-800">
                            {o.status === 'READY' ? (
                              <button
                                onClick={() => {
                                  updateSimOrderStatus(o.id, 'DISPATCHED');
                                  alert(`Job Accepted. Delivery partner route started.`);
                                }}
                                className="bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl"
                              >
                                Accept Job & Dispatch
                              </button>
                            ) : (
                              <div className="flex items-center gap-2 w-full max-w-sm">
                                <input
                                  type="text"
                                  placeholder="Enter Customer OTP (6-digits)"
                                  value={inputOtp}
                                  onChange={(e) => setInputOtp(e.target.value)}
                                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none w-full font-mono text-center tracking-widest"
                                />
                                <button
                                  onClick={() => handleOtpVerify(o.id, o.otp)}
                                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl"
                                >
                                  Verify Handover
                                </button>
                              </div>
                            )}
                          </div>
                          {otpError && <p className="text-xs text-rose-400 font-bold">{otpError}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PROCUREMENT OFFICER VIEW */}
              {activeRole === 'PROCUREMENT_OFFICER' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  
                  {/* Create PO Form */}
                  <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-4">
                    <h3 className="text-base font-bold text-violet-400">Create Supplier Purchase Order</h3>
                    <form onSubmit={handleProcurement} className="space-y-4 text-xs font-semibold">
                      <div className="space-y-1">
                        <label className="text-slate-400">SUPPLIER</label>
                        <select
                          value={poSupplier}
                          onChange={(e) => setPoSupplier(e.target.value)}
                          className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none"
                        >
                          <option value="Fresh Farms Ltd">Fresh Farms Ltd</option>
                          <option value="Global Bakery Distributors">Global Bakery Distributors</option>
                          <option value="Dairy cooperative Assoc.">Dairy cooperative Assoc.</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-slate-400">PRODUCT SKU</label>
                          <select
                            value={poSku}
                            onChange={(e) => setPoSku(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none"
                          >
                            {mockCatalog.map((c) => (
                              <option key={c.sku} value={c.sku}>{c.title}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-slate-400">ORDER QUANTITY</label>
                          <input
                            type="number"
                            value={poQty}
                            onChange={(e) => setPoQty(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none font-mono"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-400">UNIT COST ($)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={poCost}
                          onChange={(e) => setPoCost(Math.max(0.01, parseFloat(e.target.value) || 0.01))}
                          className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none font-mono"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-2.5 rounded-xl text-xs"
                      >
                        Approve PO & Receipt Goods (GRN)
                      </button>
                    </form>
                  </div>

                  {/* Supplier details stub */}
                  <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-4">
                    <h3 className="text-base font-bold text-violet-400">Supplier Directory</h3>
                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                        <p className="font-bold text-slate-200">Fresh Farms Ltd</p>
                        <p className="text-slate-500">Contact: orders@freshfarms.net</p>
                      </div>
                      <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                        <p className="font-bold text-slate-200">Global Bakery Distributors</p>
                        <p className="text-slate-500">Contact: support@globalbakery.com</p>
                      </div>
                      <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                        <p className="font-bold text-slate-200">Dairy cooperative Assoc.</p>
                        <p className="text-slate-500">Contact: sales@dairycoop.org</p>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* STORE MANAGER / AUDITOR VIEW */}
              {activeRole === 'STORE_MANAGER' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  
                  {/* Cycle count check */}
                  <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-4">
                    <h3 className="text-base font-bold text-violet-400">Perform Physical Cycle Count Audit</h3>
                    <form onSubmit={handleAuditAdjust} className="space-y-4 text-xs font-semibold">
                      <div className="space-y-1">
                        <label className="text-slate-400">SELECT PRODUCT</label>
                        <select
                          value={auditSku}
                          onChange={(e) => setAuditSku(e.target.value)}
                          className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none"
                        >
                          {mockCatalog.map((c) => (
                            <option key={c.sku} value={c.sku}>{c.title}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-400">PHYSICALLY OBSERVED QUANTITY</label>
                        <input
                          type="number"
                          value={auditQty}
                          onChange={(e) => setAuditQty(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full bg-slate-800 border border-slate-750 rounded-xl px-3 py-2 text-sm focus:outline-none font-mono"
                        />
                      </div>

                      <div className="bg-slate-900 p-3 rounded-xl border border-slate-800/80 text-xs flex justify-between font-mono text-slate-400">
                        <span>Current Ledger Count:</span>
                        <span className="text-violet-300 font-bold">{getSkuStock(auditSku)}</span>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-2.5 rounded-xl text-xs"
                      >
                        Adjust Variance & Write to Ledger
                      </button>
                    </form>
                  </div>

                  {/* SLA dashboard stub */}
                  <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-4">
                    <h3 className="text-base font-bold text-violet-400">Fulfillment SLAs</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-center">
                        <DollarSign className="w-5 h-5 mx-auto text-emerald-400 mb-1" />
                        <span className="text-[10px] text-slate-500 font-bold block">REVENUE</span>
                        <span className="text-base font-bold text-slate-200 font-mono">
                          ${simulatedOrders.filter(o=>o.status==='DELIVERED').reduce((sum,o)=>sum+o.finalCost, 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-center">
                        <TrendingUp className="w-5 h-5 mx-auto text-violet-450 mb-1" />
                        <span className="text-[10px] text-slate-500 font-bold block">FULFILLED ORDERS</span>
                        <span className="text-base font-bold text-slate-200 font-mono">
                          {simulatedOrders.filter(o=>o.status==='DELIVERED').length} / {simulatedOrders.length}
                        </span>
                      </div>
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

          {/* TAB 4: Ledger Audit Log View */}
          {activeTab === 'ledger' && (
            <div className="bg-slate-950/40 border border-slate-800 rounded-3xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-850 pb-4">
                <div>
                  <h1 className="text-xl font-bold text-white flex items-center gap-2">
                    <ClipboardCheck className="w-6 h-6 text-violet-400" />
                    Immutable Stock Ledger
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">Audit log of all stock actions. UPDATE and DELETE operations are strictly locked.</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-mono">
                  <ShieldAlert className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400 font-bold">AUDIT INTEGRITY: VERIFIED</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-semibold border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">TIMESTAMP</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">QUANTITY</th>
                      <th className="py-3 px-4">REASON</th>
                      <th className="py-3 px-4">REFERENCE ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 font-mono text-slate-350">
                    {simulatedLedger
                      .filter((l) => l.storeId === activeStoreId)
                      .map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-900/30">
                          <td className="py-3 px-4 text-slate-500">{new Date(entry.createdAt).toLocaleTimeString()}</td>
                          <td className="py-3 px-4 font-bold text-slate-300">{entry.sku}</td>
                          <td className={`py-3 px-4 font-bold ${entry.quantity > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              entry.reason === 'GOODS_RECEIPT' 
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/30' 
                                : entry.reason === 'SALE' 
                                ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/30'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}>
                              {entry.reason}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400">{entry.referenceId}</td>
                        </tr>
                      ))}
                    {simulatedLedger.filter((l) => l.storeId === activeStoreId).length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                          No ledger records created yet for this store.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

      </main>

      {/* Footer */}
      <footer className="bg-slate-950/40 border-t border-slate-850 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 JAGMART Inc. Relational database schema validated under Postgres guidelines.</p>
          <div className="flex gap-4">
            <span className="text-emerald-400 font-bold font-mono">● POSTGRESQL: OK</span>
            <span className="text-emerald-400 font-bold font-mono">● REDIS: OK</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
export { Home };
