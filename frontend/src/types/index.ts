export type ID = string;

export type ProductCategory = 'Llanta nueva' | 'Aro' | 'Cámara' | 'Ponchillo' | 'Accesorio';
export interface StockByLocation { warehouseId: ID; warehouse: string; locationId: ID; location: string; available: number; reserved: number }
export interface Product {
  id: ID; code: string; name: string; category: ProductCategory; brand: string; model: string; size: string;
  description: string; productType: 'Lote' | 'Cantidad'; cost: number; price: number;
  stock: number; reserved: number; minStock: number; active: boolean; published: boolean; photos: string[];
  construction?: string; application?: string; loadIndex?: string; speedIndex?: string;
  supplierId?: ID; lot?: string; location: string; warehouseId: ID; stockByLocation: StockByLocation[];
}

export type TireStatus = 'Disponible' | 'Reservada' | 'Vendida' | 'En revisión' | 'Dañada' | 'Retirada del inventario';
export interface UsedTire {
  id: ID; code: string; brand: string; model: string; size: string; construction: string; application: string;
  treadMm: number; overall: 'Excelente' | 'Bueno' | 'Regular' | 'Malo';
  treadCondition: string; sidewallLeft: string; sidewallRight: string; beads: string; cuts: string; cracks: string;
  irregularWear: string; deformations: string; repairs: string; notes: string; photos: string[];
  purchasePrice: number; price: number; supplierId?: ID; origin: string; acquiredAt: string;
  location: string; locationId: ID; warehouseId: ID; warehouse?: string; status: TireStatus; published: boolean; active: boolean;
  reservationId?: ID; saleId?: ID; purchaseId?: ID;
}

export interface Customer { id: ID; name: string; type: 'Empresa' | 'Persona natural' | 'Transportista' | 'Mayorista'; nit: string; phone: string; whatsapp: string; email: string; address: string; city: string; notes: string; active: boolean }
export interface Supplier { id: ID; name: string; nit: string; contact: string; phone: string; whatsapp: string; email: string; country: string; city: string; address: string; type: 'Nacional' | 'Importador' | 'Zona franca' | 'Fabricante'; notes: string; active: boolean }
export interface WarehouseLocation { id: ID; code: string; row: string; position: string; description: string; active: boolean; label: string }
export interface WarehouseSector { id: ID; code: string; name: string; notes: string; active: boolean; locations: WarehouseLocation[] }
export interface Warehouse { id: ID; code: string; name: string; address: string; description: string; notes: string; active: boolean; sectors: WarehouseSector[] }
export interface FlatLocation { id: ID; label: string; path: string; warehouseId: ID; warehouse: string; sectorId: ID; sector: string; active: boolean }
export interface StockRow { key: string; kind: 'product' | 'unit'; productId?: ID; usedTireId?: ID; code: string; name: string; category: string; brand: string; size: string; warehouseId: ID; warehouse: string; sectorId: ID; sector: string; locationId: ID; location: string; path: string; available: number; reserved: number; total: number; minStock: number; state: string }
export interface Transfer { id: ID; number: string; date: string; fromWarehouseId: ID; fromWarehouse: string; toWarehouseId: ID; toWarehouse: string; fromLocation: string; toLocation: string; productId?: ID; usedTireId?: ID; itemCode: string; itemName: string; qty: number; notes: string }

export interface TireSpec { brand: string; model: string; size: string; construction: string; application: string; treadMm: number; overall: UsedTire['overall']; location: string; notes: string }
export interface PurchaseItem { id: ID; kind: 'unit' | 'qty'; productId?: ID; description: string; qty: number; unitCost: number; discount: number; received: number; damaged: number; tire?: TireSpec; usedTireId?: ID }
export interface Extras { transport: number; insurance: number; customs: number; tariffs: number; storage: number; other: number }
export interface Reception { date: string; note: string; lines: { itemId: ID; received: number; damaged: number }[] }
export interface Purchase {
  id: ID; number: string; supplierId: ID; date: string; dueDate: string; type: 'Local' | 'Importación'; currency: 'BOB' | 'USD';
  exchangeRate: number; docNumber: string; warehouseId: ID; notes: string; country: string;
  status: 'Pendiente' | 'Parcial' | 'Recibida' | 'Anulada'; items: PurchaseItem[]; extras: Extras; paid: number; receptions: Reception[];
}

export interface SaleItem { id: ID; kind: 'unit' | 'qty'; refId: ID; code: string; description: string; qty: number; suggested: number; price: number; discount: number; cost: number; returned: number }
export interface Sale {
  id: ID; number: string; date: string; dueDate: string; customerId: ID; type: 'Contado' | 'Crédito' | 'Mayorista'; warehouseId: ID;
  payMethod: string; discount: number; notes: string; status: 'Completada' | 'Pendiente' | 'Anulada'; items: SaleItem[];
  total: number; paid: number; returned: number; reservationId?: ID;
}
export interface Payment { id: ID; date: string; kind: 'Cobro' | 'Pago' | 'Reembolso' | 'Anticipo'; refType: 'sale' | 'purchase' | 'reservation'; refId: ID; refNumber: string; partyId: ID; amount: number; method: string; notes: string; voided?: boolean; receiptId?: ID; receiptNumber?: string }
export interface Receipt { id: ID; number: string; paymentId: ID; date: string; kind: string; partyName: string; partyDoc: string; concept: string; refType: string; refNumber: string; saleId?: ID; purchaseId?: ID; amount: number; method: string; balanceBefore: number; balanceAfter: number; notes: string; issuedBy: string }
export interface SaleReturn { id: ID; number: string; date: string; saleId: ID; saleNumber: string; itemId: ID; description: string; qty: number; amount: number; reason: string; notes: string; resolution: 'Pendiente de revisión' | 'Reingresado' | 'Descartado' }
export interface Warranty { id: ID; saleId: ID; saleNumber: string; customerId: ID; description: string; code: string; startsAt: string; expires: string; status: 'Vigente' | 'Reclamada' | 'Vencida' }
export interface Reservation {
  id: ID; number: string; customerId: ID; kind: 'unit' | 'qty'; refId: ID; description: string; qty: number; date: string; due: string;
  deposit: number; notes: string; status: 'Pendiente' | 'Confirmada' | 'Convertida en venta' | 'Cancelada' | 'Vencida'; saleId?: ID; warehouseId?: ID;
}
export interface Expense { id: ID; concept: string; category: string; date: string; amount: number; doc: string; notes: string; active: boolean }
export interface Movement { id: ID; date: string; type: 'Entrada' | 'Salida' | 'Ajuste' | 'Transferencia'; itemCode: string; itemName: string; qty: number; reason: string; doc: string; user: string }
export interface Inquiry { id: ID; date: string; name: string; phone: string; productId?: ID; productName: string; message: string; status: 'Nueva' | 'Atendida' }
export interface CashMovement { id: ID; date: string; type: 'Ingreso' | 'Egreso'; concept: string; amount: number; source: string; session: number }

export interface QuotationItem { id: ID; kind: 'unit' | 'qty'; refId: ID; code: string; description: string; qty: number; price: number; discount: number }
export interface Quotation { id: ID; number: string; date: string; validUntil: string; customerId?: ID; customerName: string; customerNit: string; customerPhone: string; customerEmail: string; status: 'Pendiente' | 'Aprobada' | 'Convertida' | 'Vencida' | 'Anulada'; discount: number; total: number; notes: string; conditions: string; saleId?: ID; items: QuotationItem[] }
export interface CompanySettings { name: string; slogan: string; phone: string; email: string; address: string; whatsapp: string; whatsappLabel: string; hours: string; nit?: string; quotationConditions?: string }

export type RoleCode = 'SUPERADMIN' | 'ADMIN' | 'VENDEDOR' | 'INVENTARIO' | 'CAJERO' | 'GERENTE' | 'CONTADOR' | 'AUDITOR' | 'CLIENTE' | string;
export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  phone: string;
  isActive: boolean;
  mustChangePassword: boolean;
  customerId: string | null;
  lastLoginAt: string | null;
  roles: RoleCode[];
  permissions: string[];
  sessionId?: string;
}
export interface UserSessionInfo {
  id: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current?: boolean;
}
export interface AdminUserRow {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  phone: string;
  isActive: boolean;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  customerId: string | null;
  createdAt: string;
  roles: { code: string; name: string }[];
  activeSessions: number;
}
export interface RoleDefinition {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  usersCount: number;
  permissions: string[];
}
export interface PermissionDef {
  id: string;
  code: string;
  module: string;
  name: string;
  description: string;
}
export interface AuditLogRow {
  id: string;
  userId: string | null;
  userEmail: string;
  userName: string;
  action: string;
  module: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, any> | null;
  ipAddress: string;
  userAgent: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'DENIED';
  createdAt: string;
}
