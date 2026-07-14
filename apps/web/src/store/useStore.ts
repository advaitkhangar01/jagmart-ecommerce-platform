import { create } from 'zustand';
import { Role } from '@jagmart/shared';

export interface CartItem {
  sku: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface Store {
  id: string;
  name: string;
  location: string;
}

export interface OrderSim {
  id: string;
  customerId: string;
  storeId: string;
  storeName: string;
  items: { sku: string; title: string; quantity: number; price: number }[];
  totalCost: number;
  discountCost: number;
  finalCost: number;
  status: 'CREATED' | 'CONFIRMED' | 'READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED' | 'REFUNDED';
  deliveryAddress: string;
  otp: string;
  createdAt: string;
  deliveryPartnerId?: string;
}

export interface LedgerEntrySim {
  id: string;
  storeId: string;
  sku: string;
  quantity: number;
  reason: 'GOODS_RECEIPT' | 'SALE' | 'RESERVATION' | 'RELEASE' | 'RETURN' | 'AUDIT_ADJUSTMENT' | 'DAMAGE_WRITE_OFF';
  referenceId: string;
  createdAt: string;
}

interface JagmartState {
  // Config / Setup
  stores: Store[];
  activeStoreId: string;
  activeRole: Role;
  apiOnline: boolean;
  couponCode: string;
  
  // Cart
  cart: CartItem[];
  
  // Simulated local db records (enables full frontend play without backend dependencies)
  simulatedOrders: OrderSim[];
  simulatedLedger: LedgerEntrySim[];
  
  // Actions
  setApiOnline: (online: boolean) => void;
  setActiveStore: (storeId: string) => void;
  setActiveRole: (role: Role) => void;
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  removeFromCart: (sku: string) => void;
  updateCartQuantity: (sku: string, qty: number) => void;
  clearCart: () => void;
  setCoupon: (code: string) => void;
  
  // Sim operations
  addSimOrder: (order: OrderSim) => void;
  updateSimOrderStatus: (orderId: string, status: OrderSim['status']) => void;
  addSimLedgerEntry: (entry: Omit<LedgerEntrySim, 'id' | 'createdAt'>) => void;
}

export const useStore = create<JagmartState>((set) => ({
  stores: [
    { id: 'store-1-delhi', name: 'Dark Store Delhi Central', location: 'Connaught Place, Delhi' },
    { id: 'store-2-mumbai', name: 'Dark Store Mumbai West', location: 'Bandra West, Mumbai' },
    { id: 'store-3-blr', name: 'Dark Store Bangalore East', location: 'Indiranagar, Bangalore' },
  ],
  activeStoreId: 'store-1-delhi',
  activeRole: 'CUSTOMER',
  apiOnline: false,
  couponCode: '',
  cart: [],
  simulatedOrders: [],
  simulatedLedger: [
    // Pre-seed some stock for checkout demo
    { id: 'led-1', storeId: 'store-1-delhi', sku: 'SKU-APPLE-100', quantity: 50, reason: 'GOODS_RECEIPT', referenceId: 'PO-MOCK-1', createdAt: new Date().toISOString() },
    { id: 'led-2', storeId: 'store-1-delhi', sku: 'SKU-MILK-200', quantity: 30, reason: 'GOODS_RECEIPT', referenceId: 'PO-MOCK-1', createdAt: new Date().toISOString() },
    { id: 'led-3', storeId: 'store-1-delhi', sku: 'SKU-BREAD-300', quantity: 20, reason: 'GOODS_RECEIPT', referenceId: 'PO-MOCK-2', createdAt: new Date().toISOString() },
  ],

  setApiOnline: (online) => set({ apiOnline: online }),
  setActiveStore: (storeId) => set({ activeStoreId: storeId }),
  setActiveRole: (role) => set({ activeRole: role }),
  
  addToCart: (item, qty = 1) => set((state) => {
    const existing = state.cart.find((c) => c.sku === item.sku);
    if (existing) {
      return {
        cart: state.cart.map((c) => c.sku === item.sku ? { ...c, quantity: c.quantity + qty } : c)
      };
    }
    return { cart: [...state.cart, { ...item, quantity: qty }] };
  }),

  removeFromCart: (sku) => set((state) => ({
    cart: state.cart.filter((c) => c.sku !== sku)
  })),

  updateCartQuantity: (sku, qty) => set((state) => ({
    cart: qty <= 0 
      ? state.cart.filter((c) => c.sku !== sku)
      : state.cart.map((c) => c.sku === sku ? { ...c, quantity: qty } : c)
  })),

  clearCart: () => set({ cart: [], couponCode: '' }),
  setCoupon: (code) => set({ couponCode: code }),

  addSimOrder: (order) => set((state) => ({
    simulatedOrders: [order, ...state.simulatedOrders]
  })),

  updateSimOrderStatus: (orderId, status) => set((state) => ({
    simulatedOrders: state.simulatedOrders.map((o) => o.id === orderId ? { ...o, status } : o)
  })),

  addSimLedgerEntry: (entry) => set((state) => ({
    simulatedLedger: [
      {
        ...entry,
        id: `led-${Math.random().toString(36).substring(2, 9)}`,
        createdAt: new Date().toISOString()
      },
      ...state.simulatedLedger
    ]
  }))
}));
