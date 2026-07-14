import { Controller, Post, Patch, Get, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { RequirePermissions } from '../auth/permissions.decorator.js';
import { RbacGuard } from '../../common/guards/rbac.guard.js';

@Controller('catalog')
@UseGuards(RbacGuard)
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post('categories')
  @RequirePermissions('catalog.write')
  async createCategory(
    @Body('name') name: string,
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.catalogService.createCategory(name, orgId);
  }

  @Post('products')
  @RequirePermissions('catalog.write')
  async createProduct(
    @Body() body: { sku: string; categoryId: string; name: string; description?: string; image?: string; defaultPrice?: number },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.catalogService.createProduct({
      ...body,
      organizationId: orgId,
      userId: req.user.userId
    });
  }

  @Patch('products/:id')
  @RequirePermissions('catalog.write')
  async updateProduct(
    @Param('id') id: string,
    @Body() body: { name?: string; description?: string; image?: string },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.catalogService.updateProduct({
      productId: id,
      ...body,
      organizationId: orgId,
      userId: req.user.userId
    });
  }

  @Post('store-overrides')
  @RequirePermissions('catalog.write')
  async setOverride(
    @Body() body: { productId: string; storeId: string; price: number; isActive?: boolean },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.catalogService.createStoreProductOverride({
      ...body,
      organizationId: orgId,
      userId: req.user.userId
    });
  }

  @Get('stores/:storeId')
  @RequirePermissions('catalog.read')
  async getStoreProducts(@Param('storeId') storeId: string) {
    return this.catalogService.getStoreProducts(storeId);
  }

  @Get('stores/:storeId/products/:sku')
  @RequirePermissions('catalog.read')
  async resolvePrice(
    @Param('storeId') storeId: string,
    @Param('sku') sku: string,
    @Query('coupon') coupon?: string
  ) {
    return this.catalogService.resolveProductPrice(storeId, sku, coupon);
  }
}
export default CatalogController;
