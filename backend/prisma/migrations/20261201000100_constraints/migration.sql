-- Restricciones de integridad adicionales (CHECK) para proteger inventario, pagos y estados.
ALTER TABLE "StockLevel" ADD CONSTRAINT "StockLevel_available_nonneg" CHECK ("available" >= 0 AND "reserved" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_money_nonneg" CHECK ("cost" >= 0 AND "price" >= 0 AND "minStock" >= 0);
ALTER TABLE "UsedTire" ADD CONSTRAINT "UsedTire_status_chk" CHECK ("status" IN ('Disponible','Reservada','Vendida','En revisión','Dañada','Retirada del inventario'));
ALTER TABLE "UsedTire" ADD CONSTRAINT "UsedTire_money_nonneg" CHECK ("purchasePrice" >= 0 AND "price" >= 0 AND "treadMm" >= 0);
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_status_chk" CHECK ("status" IN ('Pendiente','Parcial','Recibida','Anulada'));
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_qty_chk" CHECK ("qty" > 0 AND "received" >= 0 AND "damaged" >= 0 AND "received" + "damaged" <= "qty");
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_status_chk" CHECK ("status" IN ('Completada','Pendiente','Anulada'));
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_amounts_chk" CHECK ("total" >= 0 AND "paid" >= 0 AND "returned" >= 0);
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_qty_chk" CHECK ("qty" > 0 AND "returned" >= 0 AND "returned" <= "qty" AND "price" >= 0);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_chk" CHECK ("amount" > 0);
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_status_chk" CHECK ("status" IN ('Pendiente','Confirmada','Convertida en venta','Cancelada','Vencida'));
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_status_chk" CHECK ("status" IN ('Pendiente','Aprobada','Convertida','Vencida','Anulada'));
ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_type_chk" CHECK ("type" IN ('Ingreso','Egreso') AND "amount" > 0);
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_amount_chk" CHECK ("amount" > 0);
