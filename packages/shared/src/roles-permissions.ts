export type Permission =
  | 'catalog.read'
  | 'catalog.write'
  | 'inventory.adjust'
  | 'inventory.audit'
  | 'procurement.create'
  | 'procurement.approve'
  | 'orders.read'
  | 'orders.create'
  | 'orders.write'
  | 'orders.assign'
  | 'refunds.approve'
  | 'delivery.read'
  | 'delivery.write'
  | 'users.manage'
  | 'reports.view'
  | 'system.configure';

export type Role =
  | 'CUSTOMER'
  | 'DELIVERY_PARTNER'
  | 'DARK_STORE_STAFF'
  | 'STORE_MANAGER'
  | 'PROCUREMENT_OFFICER'
  | 'ADMIN';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  CUSTOMER: [
    'catalog.read',
    'orders.read',
    'orders.create'
  ],
  DELIVERY_PARTNER: [
    'catalog.read',
    'orders.read',
    'delivery.read',
    'delivery.write'
  ],
  DARK_STORE_STAFF: [
    'catalog.read',
    'inventory.audit',
    'orders.read',
    'orders.write'
  ],
  STORE_MANAGER: [
    'catalog.read',
    'catalog.write',
    'inventory.adjust',
    'inventory.audit',
    'orders.read',
    'orders.write',
    'orders.assign',
    'reports.view'
  ],
  PROCUREMENT_OFFICER: [
    'catalog.read',
    'procurement.create',
    'procurement.approve'
  ],
  ADMIN: [
    'catalog.read',
    'catalog.write',
    'inventory.adjust',
    'inventory.audit',
    'procurement.create',
    'procurement.approve',
    'orders.read',
    'orders.create',
    'orders.write',
    'orders.assign',
    'refunds.approve',
    'delivery.read',
    'delivery.write',
    'users.manage',
    'reports.view',
    'system.configure'
  ]
};

export function hasPermission(role: Role, permission: Permission): boolean {
  const permissions = ROLE_PERMISSIONS[role];
  if (!permissions) return false;
  return permissions.includes(permission);
}
