import { Injectable } from '@nestjs/common';

export interface FinalPriceResult {
  basePrice: number;
  discountApplied: number;
  couponApplied: number;
  taxAmount: number;
  finalPrice: number;
  taxRatePercentage: number;
}

export class PriceResolver {
  resolve(storePrice: number): number {
    return storePrice;
  }
}

export class DiscountResolver {
  resolve(price: number, activeDiscounts: { type: 'FLAT' | 'PERCENTAGE'; value: number }[]): { discountAmount: number; priceAfterDiscount: number } {
    if (!activeDiscounts || activeDiscounts.length === 0) {
      return { discountAmount: 0, priceAfterDiscount: price };
    }

    // Default Stacking Rule: Only one discount source applies (most favorable to margin protection)
    let maxDiscount = 0;
    for (const discount of activeDiscounts) {
      let currentDiscount = 0;
      if (discount.type === 'FLAT') {
        currentDiscount = discount.value;
      } else if (discount.type === 'PERCENTAGE') {
        currentDiscount = price * (discount.value / 100);
      }
      if (currentDiscount > maxDiscount) {
        maxDiscount = currentDiscount;
      }
    }

    // Cap discount to prevent negative pricing
    const discountAmount = Math.min(price, maxDiscount);
    return {
      discountAmount: Number(discountAmount.toFixed(2)),
      priceAfterDiscount: Number((price - discountAmount).toFixed(2))
    };
  }
}

export class CouponResolver {
  resolve(
    price: number,
    coupon?: { type: 'FLAT' | 'PERCENTAGE'; value: number; minOrderValue?: number }
  ): { couponAmount: number; priceAfterCoupon: number } {
    if (!coupon) {
      return { couponAmount: 0, priceAfterCoupon: price };
    }

    if (coupon.minOrderValue && price < coupon.minOrderValue) {
      return { couponAmount: 0, priceAfterCoupon: price };
    }

    let couponAmount = 0;
    if (coupon.type === 'FLAT') {
      couponAmount = coupon.value;
    } else if (coupon.type === 'PERCENTAGE') {
      couponAmount = price * (coupon.value / 100);
    }

    // Cap to prevent negative pricing
    couponAmount = Math.min(price, couponAmount);

    return {
      couponAmount: Number(couponAmount.toFixed(2)),
      priceAfterCoupon: Number((price - couponAmount).toFixed(2))
    };
  }
}

export class TaxResolver {
  resolve(taxableAmount: number, taxRatePercentage: number): number {
    // Calculates tax fraction contained in the price (inclusive tax model)
    // Tax = Price - (Price / (1 + Rate))
    const rate = taxRatePercentage / 100;
    const taxAmount = taxableAmount - taxableAmount / (1 + rate);
    return Number(taxAmount.toFixed(2));
  }
}

@Injectable()
export class PricingEngine {
  private readonly priceResolver = new PriceResolver();
  private readonly discountResolver = new DiscountResolver();
  private readonly couponResolver = new CouponResolver();
  private readonly taxResolver = new TaxResolver();

  calculate(params: {
    storePrice: number;
    activeDiscounts: { type: 'FLAT' | 'PERCENTAGE'; value: number }[];
    coupon?: { type: 'FLAT' | 'PERCENTAGE'; value: number; minOrderValue?: number };
    taxRatePercentage?: number; // Inclusive tax rate percentage (default: 18% standard)
  }): FinalPriceResult {
    const taxRate = params.taxRatePercentage !== undefined ? params.taxRatePercentage : 18;

    // 1. Resolve base price
    const basePrice = this.priceResolver.resolve(params.storePrice);

    // 2. Resolve discount
    const { discountAmount, priceAfterDiscount } = this.discountResolver.resolve(
      basePrice,
      params.activeDiscounts
    );

    // 3. Resolve coupon
    const { couponAmount, priceAfterCoupon } = this.couponResolver.resolve(
      priceAfterDiscount,
      params.coupon
    );

    // 4. Resolve tax (inclusive)
    const taxAmount = this.taxResolver.resolve(priceAfterCoupon, taxRate);

    return {
      basePrice,
      discountApplied: discountAmount,
      couponApplied: couponAmount,
      taxAmount,
      finalPrice: priceAfterCoupon,
      taxRatePercentage: taxRate
    };
  }
}
export default PricingEngine;
