import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

export const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  role: z.enum(['CUSTOMER', 'DELIVERY_PARTNER', 'DARK_STORE_STAFF', 'STORE_MANAGER', 'PROCUREMENT_OFFICER', 'ADMIN']).default('CUSTOMER')
});

export const CreateProductSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  sku: z.string().min(3),
  categoryId: z.string().uuid(),
  image: z.string().optional()
});

export const CreateStoreProductSchema = z.object({
  storeId: z.string().uuid(),
  productId: z.string().uuid(),
  price: z.number().positive(),
  isActive: z.boolean().default(true)
});

export const UpdateInventorySchema = z.object({
  storeId: z.string().uuid(),
  sku: z.string().min(3),
  quantity: z.number().int(),
  reason: z.enum(['GOODS_RECEIPT', 'SALE', 'RESERVATION', 'RELEASE', 'RETURN', 'AUDIT_ADJUSTMENT', 'DAMAGE_WRITE_OFF'])
});

export const CreateOrderSchema = z.object({
  storeId: z.string().uuid(),
  items: z.array(z.object({
    sku: z.string().min(3),
    quantity: z.number().int().positive()
  })).min(1),
  deliveryAddress: z.string().min(5),
  couponCode: z.string().optional()
});

export const CreatePurchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  storeId: z.string().uuid(),
  items: z.array(z.object({
    sku: z.string().min(3),
    orderedQuantity: z.number().int().positive(),
    unitCost: z.number().positive()
  })).min(1)
});

export const VerifyDeliveryOtpSchema = z.object({
  deliveryJobId: z.string().uuid(),
  otp: z.string().length(6)
});

export type LoginInput = z.infer<typeof LoginSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type CreateStoreProductInput = z.infer<typeof CreateStoreProductSchema>;
export type UpdateInventoryInput = z.infer<typeof UpdateInventorySchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof CreatePurchaseOrderSchema>;
export type VerifyDeliveryOtpInput = z.infer<typeof VerifyDeliveryOtpSchema>;
