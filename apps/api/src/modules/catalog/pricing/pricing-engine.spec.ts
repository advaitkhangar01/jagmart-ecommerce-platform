import { PricingEngine, PriceResolver, DiscountResolver, CouponResolver, TaxResolver } from './pricing-engine';

describe('Pricing Engine Suite', () => {
  let engine: PricingEngine;

  beforeEach(() => {
    engine = new PricingEngine();
  });

  describe('PriceResolver', () => {
    it('should resolve base store prices', () => {
      const resolver = new PriceResolver();
      expect(resolver.resolve(100)).toBe(100);
    });
  });

  describe('DiscountResolver', () => {
    it('should select the best discount maximizing margin protection (only one discount source applies, most favorable to margin)', () => {
      const resolver = new DiscountResolver();
      const discounts = [
        { type: 'FLAT' as const, value: 10 },        // $10 discount
        { type: 'PERCENTAGE' as const, value: 20 }  // 20% of $80 is $16 discount
      ];
      const result = resolver.resolve(80, discounts);
      // Best discount is 20% ($16 discount)
      expect(result.discountAmount).toBe(16);
      expect(result.priceAfterDiscount).toBe(64);
    });

    it('should handle zero active discounts', () => {
      const resolver = new DiscountResolver();
      const result = resolver.resolve(100, []);
      expect(result.discountAmount).toBe(0);
      expect(result.priceAfterDiscount).toBe(100);
    });
  });

  describe('CouponResolver', () => {
    it('should apply percentage coupons correctly', () => {
      const resolver = new CouponResolver();
      const coupon = { type: 'PERCENTAGE' as const, value: 10 };
      const result = resolver.resolve(100, coupon);
      expect(result.couponAmount).toBe(10);
      expect(result.priceAfterCoupon).toBe(90);
    });

    it('should reject coupons below minimum order value', () => {
      const resolver = new CouponResolver();
      const coupon = { type: 'FLAT' as const, value: 20, minOrderValue: 150 };
      const result = resolver.resolve(100, coupon);
      expect(result.couponAmount).toBe(0);
      expect(result.priceAfterCoupon).toBe(100);
    });
  });

  describe('TaxResolver', () => {
    it('should calculate inclusive tax correctly', () => {
      const resolver = new TaxResolver();
      // For $118 item price with 18% inclusive tax:
      // Tax = 118 - (118 / 1.18) = 118 - 100 = 18
      const tax = resolver.resolve(118, 18);
      expect(tax).toBe(18);
    });
  });

  describe('PricingEngine Pipeline', () => {
    it('should execute pricing pipeline stages in order', () => {
      const result = engine.calculate({
        storePrice: 100,
        activeDiscounts: [
          { type: 'FLAT' as const, value: 10 } // Price becomes 90
        ],
        coupon: { type: 'PERCENTAGE' as const, value: 10 }, // 10% of 90 is 9. Price becomes 81
        taxRatePercentage: 18 // Inclusive tax in 81 is 81 - (81/1.18) = 12.36
      });

      expect(result.basePrice).toBe(100);
      expect(result.discountApplied).toBe(10);
      expect(result.couponApplied).toBe(9);
      expect(result.finalPrice).toBe(81);
      expect(result.taxAmount).toBe(12.36);
    });
  });
});
export default {};
