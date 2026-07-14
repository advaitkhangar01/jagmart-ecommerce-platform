import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { PricingEngine } from './pricing/pricing-engine.js';
import { AuditService } from '../../common/audit/audit.service.js';

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingEngine: PricingEngine,
    private readonly audit: AuditService
  ) {}

  async createCategory(name: string, organizationId: string) {
    const existing = await this.prisma.category.findUnique({ where: { name } });
    if (existing) {
      throw new ConflictException(`Category ${name} already exists`);
    }

    return this.prisma.category.create({
      data: { name, organizationId }
    });
  }

  async createProduct(params: {
    sku: string;
    categoryId: string;
    name: string;
    description?: string;
    image?: string;
    organizationId: string;
    defaultPrice?: number;
    userId?: string;
  }) {
    const existing = await this.prisma.product.findUnique({ where: { sku: params.sku } });
    if (existing) {
      throw new ConflictException(`Product with SKU ${params.sku} already exists`);
    }

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: params.sku,
          categoryId: params.categoryId,
          organizationId: params.organizationId
        }
      });

      const version = await tx.productVersion.create({
        data: {
          productId: product.id,
          versionNumber: 1,
          title: params.name,
          description: params.description || '',
          image: params.image || '',
          sku: params.sku,
          organizationId: params.organizationId
        }
      });

      // If a default price is provided, set a default StoreProduct if we have a store
      if (params.defaultPrice) {
        const store = await tx.store.findFirst({ where: { organizationId: params.organizationId } });
        if (store) {
          await tx.storeProduct.create({
            data: {
              storeId: store.id,
              productId: product.id,
              price: params.defaultPrice,
              isActive: true,
              organizationId: params.organizationId
            }
          });
        }
      }

      await this.audit.log({
        module: 'CATALOG',
        action: 'CREATE_PRODUCT',
        afterValue: { productId: product.id, versionId: version.id, sku: params.sku },
        organizationId: params.organizationId,
        userId: params.userId
      });

      return { product, version };
    });
  }

  async updateProduct(params: {
    productId: string;
    name?: string;
    description?: string;
    image?: string;
    organizationId: string;
    userId?: string;
  }) {
    const product = await this.prisma.product.findUnique({
      where: { id: params.productId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } }
    });

    if (!product) {
      throw new NotFoundException(`Product ${params.productId} not found`);
    }

    const latestVersion = product.versions[0];
    const nextVersionNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

    return this.prisma.$transaction(async (tx) => {
      const version = await tx.productVersion.create({
        data: {
          productId: product.id,
          versionNumber: nextVersionNumber,
          title: params.name !== undefined ? params.name : (latestVersion?.title || ''),
          description: params.description !== undefined ? params.description : (latestVersion?.description || ''),
          image: params.image !== undefined ? params.image : (latestVersion?.image || ''),
          sku: product.sku,
          organizationId: params.organizationId
        }
      });

      await this.audit.log({
        module: 'CATALOG',
        action: 'UPDATE_PRODUCT_VERSION',
        beforeValue: latestVersion,
        afterValue: version,
        organizationId: params.organizationId,
        userId: params.userId
      });

      return version;
    });
  }

  async createStoreProductOverride(params: {
    productId: string;
    storeId: string;
    price: number;
    isActive?: boolean;
    organizationId: string;
    userId?: string;
  }) {
    const storeProduct = await this.prisma.storeProduct.upsert({
      where: {
        storeId_productId: {
          storeId: params.storeId,
          productId: params.productId
        }
      },
      create: {
        storeId: params.storeId,
        productId: params.productId,
        price: params.price,
        isActive: params.isActive !== undefined ? params.isActive : true,
        organizationId: params.organizationId
      },
      update: {
        price: params.price,
        isActive: params.isActive !== undefined ? params.isActive : undefined
      }
    });

    await this.audit.log({
      module: 'CATALOG',
      action: 'SET_STORE_OVERRIDE',
      afterValue: storeProduct,
      organizationId: params.organizationId,
      storeId: params.storeId,
      userId: params.userId
    });

    return storeProduct;
  }

  async getStoreProducts(storeId: string) {
    const storeProducts = await this.prisma.storeProduct.findMany({
      where: { storeId, isActive: true },
      include: {
        product: {
          include: {
            versions: { orderBy: { versionNumber: 'desc' }, take: 1 }
          }
        }
      }
    });

    return storeProducts.map((sp) => {
      const latestVer = sp.product.versions[0];
      const calculation = this.pricingEngine.calculate({
        storePrice: Number(sp.price),
        activeDiscounts: [] // Can plug in promo rules here
      });

      return {
        id: sp.id,
        productId: sp.productId,
        sku: sp.product.sku,
        title: latestVer ? latestVer.title : 'Unknown Product',
        description: latestVer ? latestVer.description : '',
        image: latestVer ? latestVer.image : '',
        price: calculation
      };
    });
  }

  async resolveProductPrice(storeId: string, sku: string, couponCode?: string) {
    const sp = await this.prisma.storeProduct.findFirst({
      where: { storeId, product: { sku } },
      include: {
        product: {
          include: {
            versions: { orderBy: { versionNumber: 'desc' }, take: 1 }
          }
        }
      }
    });

    if (!sp) {
      throw new NotFoundException(`Product ${sku} not available at store ${storeId}`);
    }

    const latestVer = sp.product.versions[0];
    if (!latestVer) {
      throw new NotFoundException(`Product version history missing for SKU: ${sku}`);
    }

    // Dynamic Coupon mock query
    let coupon = undefined;
    if (couponCode) {
      // Stub resolution logic
      if (couponCode.toUpperCase() === 'JAG30') {
        coupon = { type: 'PERCENTAGE' as const, value: 30, minOrderValue: 200 };
      } else if (couponCode.toUpperCase() === 'FLAT50') {
        coupon = { type: 'FLAT' as const, value: 50, minOrderValue: 100 };
      }
    }

    const calculation = this.pricingEngine.calculate({
      storePrice: Number(sp.price),
      activeDiscounts: [], // Stub active discounts
      coupon,
    });

    return {
      storeProduct: sp,
      latestVersion: latestVer,
      priceDetails: calculation
    };
  }

  async resolveProductVersion(versionId: string) {
    const version = await this.prisma.productVersion.findUnique({
      where: { id: versionId }
    });
    if (!version) {
      throw new NotFoundException(`Product version ${versionId} not found`);
    }
    return version;
  }
}
export default CatalogService;
