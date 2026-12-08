-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'STAFF', 'KARIGAR');

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "fy" VARCHAR(32) NOT NULL DEFAULT 'FY 2026-27',
    "gstin" VARCHAR(32) NOT NULL DEFAULT '',
    "pan" VARCHAR(32) NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "username" VARCHAR(128) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STAFF',
    "karigar_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_locations" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "location_id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(64) NOT NULL DEFAULT 'Main Store',
    "address" TEXT NOT NULL DEFAULT '',
    "city" VARCHAR(128) NOT NULL DEFAULT 'Jaipur',
    "contact_person" VARCHAR(255) NOT NULL DEFAULT 'Rakesh Mehta',
    "phone" VARCHAR(64) NOT NULL DEFAULT '',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metal_rates" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "metal" VARCHAR(64) NOT NULL,
    "purity" DECIMAL(8,3) NOT NULL DEFAULT 99.9,
    "rate" DECIMAL(18,2) NOT NULL,
    "unit" VARCHAR(32) NOT NULL DEFAULT 'per g',
    "change" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "updated" VARCHAR(64) NOT NULL DEFAULT 'Just now',
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "metal_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "prefix" VARCHAR(64) NOT NULL,
    "period_key" VARCHAR(16) NOT NULL DEFAULT '',
    "last_seq" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "tone" VARCHAR(64) NOT NULL DEFAULT 'info',
    "category" VARCHAR(64) NOT NULL DEFAULT 'System',
    "priority" VARCHAR(32) NOT NULL DEFAULT 'Normal',
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "branch_id" VARCHAR(64) NOT NULL DEFAULT 'MAIN',
    "user" VARCHAR(255) NOT NULL,
    "user_id" VARCHAR(128) NOT NULL DEFAULT '',
    "role" VARCHAR(64) NOT NULL DEFAULT 'Admin',
    "action" VARCHAR(64) NOT NULL,
    "module" VARCHAR(64) NOT NULL,
    "record_id" VARCHAR(128) NOT NULL DEFAULT '',
    "record_title" VARCHAR(255) NOT NULL DEFAULT '',
    "old_value" JSONB,
    "new_value" JSONB,
    "ip_address" VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
    "device" VARCHAR(255) NOT NULL DEFAULT 'Web Browser',
    "notes" TEXT NOT NULL DEFAULT '',
    "timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "ac_no" VARCHAR(64) NOT NULL DEFAULT '',
    "name" VARCHAR(255) NOT NULL,
    "shop_name" VARCHAR(255) NOT NULL DEFAULT '',
    "type" VARCHAR(64) NOT NULL DEFAULT 'Customer',
    "group" VARCHAR(64) NOT NULL DEFAULT 'CUSTOMER',
    "city" VARCHAR(128) NOT NULL DEFAULT '',
    "state" VARCHAR(128) NOT NULL DEFAULT '',
    "pincode" VARCHAR(32) NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "phone" VARCHAR(64) NOT NULL DEFAULT '',
    "mobile" VARCHAR(64) NOT NULL DEFAULT '',
    "whatsapp" VARCHAR(64) NOT NULL DEFAULT '',
    "email" VARCHAR(255) NOT NULL DEFAULT '',
    "contact_person" VARCHAR(255) NOT NULL DEFAULT '',
    "gstin" VARCHAR(32) NOT NULL DEFAULT '',
    "pan" VARCHAR(32) NOT NULL DEFAULT '',
    "status" VARCHAR(32) NOT NULL DEFAULT 'Active',
    "credit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit_limit" DECIMAL(18,2) NOT NULL DEFAULT 500000,
    "payment_terms" INTEGER NOT NULL DEFAULT 30,
    "outstanding" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_balance_type" VARCHAR(32) NOT NULL DEFAULT 'Receivable',
    "gold_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_gold_fine" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_gold_fine_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "opening_silver_fine" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_silver_fine_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "opening_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_amount_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "opening_bal_date" DATE,
    "opening_profit_percent" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "total_sales" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_purchases" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_jama" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_diya" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_gold_received" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_gold_issued" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_silver_received" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_silver_issued" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "advance_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "avatar_url" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "updated_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_heads" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "group" VARCHAR(64) NOT NULL DEFAULT 'EXPENSES (DIRECT)',
    "opening_cash" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_cash_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "expense_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "ac_no" VARCHAR(64) NOT NULL DEFAULT '',
    "name" VARCHAR(255) NOT NULL,
    "firm_name" VARCHAR(255) NOT NULL DEFAULT '',
    "type" VARCHAR(64) NOT NULL DEFAULT 'Bullion Dealer',
    "group" VARCHAR(64) NOT NULL DEFAULT 'SUPPLIER',
    "city" VARCHAR(128) NOT NULL DEFAULT '',
    "state" VARCHAR(128) NOT NULL DEFAULT '',
    "pincode" VARCHAR(32) NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "phone" VARCHAR(64) NOT NULL DEFAULT '',
    "mobile" VARCHAR(64) NOT NULL DEFAULT '',
    "whatsapp" VARCHAR(64) NOT NULL DEFAULT '',
    "email" VARCHAR(255) NOT NULL DEFAULT '',
    "contact_person" VARCHAR(255) NOT NULL DEFAULT '',
    "gstin" VARCHAR(32) NOT NULL DEFAULT '',
    "pan" VARCHAR(32) NOT NULL DEFAULT '',
    "status" VARCHAR(32) NOT NULL DEFAULT 'Active',
    "outstanding" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_cash" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_cash_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "fine_gold_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_gold_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "silver_fine_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_opening" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_type" VARCHAR(16) NOT NULL DEFAULT 'Dr',
    "bal_date" DATE,
    "profit_percent" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "bank_details" TEXT NOT NULL DEFAULT '',
    "remarks" TEXT NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "karigars" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "username" VARCHAR(128) NOT NULL DEFAULT '',
    "phone" VARCHAR(64) NOT NULL DEFAULT '',
    "specialization" VARCHAR(255) NOT NULL DEFAULT 'General Ornaments',
    "status" VARCHAR(32) NOT NULL DEFAULT 'Active',
    "gold_issued" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gold_returned" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "job_count" INTEGER NOT NULL DEFAULT 0,
    "job_material_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "fine_gold_khata" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_khata" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "diamond_khata_carats" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "diamond_khata_pcs" INTEGER NOT NULL DEFAULT 0,
    "cash_khata_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "opening_fine_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_cash" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "bal_date" DATE,
    "casting_rate_per_gm" DECIMAL(12,2) NOT NULL DEFAULT 2.0,
    "setting_rate_per_pc" DECIMAL(12,2) NOT NULL DEFAULT 15.0,
    "polishing_rate_per_gm" DECIMAL(12,2) NOT NULL DEFAULT 1.0,
    "is_sub_supplier" BOOLEAN NOT NULL DEFAULT false,
    "parent_supplier_id" UUID,
    "parent_supplier_name" VARCHAR(255) NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "karigars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_lots" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "lot" VARCHAR(128) NOT NULL,
    "sku" VARCHAR(128) NOT NULL DEFAULT '',
    "barcode" VARCHAR(128) NOT NULL DEFAULT '',
    "item_name" VARCHAR(255) NOT NULL DEFAULT '',
    "product_code" VARCHAR(128) NOT NULL DEFAULT '',
    "category" VARCHAR(128) NOT NULL DEFAULT 'Gold Jewellery',
    "sub_category" VARCHAR(128) NOT NULL DEFAULT 'Necklace',
    "brand" VARCHAR(128) NOT NULL DEFAULT 'Ankit Jewellers',
    "collection_name" VARCHAR(128) NOT NULL DEFAULT 'Bridal 2026',
    "design_number" VARCHAR(128) NOT NULL DEFAULT '',
    "hsn_sac" VARCHAR(32) NOT NULL DEFAULT '7113',
    "gst_rate" DECIMAL(8,3) NOT NULL DEFAULT 3.0,
    "unit" VARCHAR(32) NOT NULL DEFAULT 'Pcs',
    "product_type" VARCHAR(64) NOT NULL DEFAULT 'Finished Product',
    "metal" VARCHAR(64) NOT NULL DEFAULT 'Gold',
    "purity" VARCHAR(64) NOT NULL DEFAULT '916 (22K)',
    "stamp" VARCHAR(64) NOT NULL DEFAULT '22K',
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "wstg" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "gold_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_type" VARCHAR(128) NOT NULL DEFAULT '',
    "stone_quantity" INTEGER NOT NULL DEFAULT 0,
    "making_charge" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "making_charge_type" VARCHAR(32) NOT NULL DEFAULT 'Per Gram',
    "rate_per_gram" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "labour_rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "labour_on" VARCHAR(16) NOT NULL DEFAULT 'Wt',
    "other_charges" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "size" VARCHAR(64) NOT NULL DEFAULT '',
    "color" VARCHAR(64) NOT NULL DEFAULT 'Yellow Gold',
    "finish" VARCHAR(64) NOT NULL DEFAULT 'Glossy',
    "gender" VARCHAR(32) NOT NULL DEFAULT 'Unisex',
    "occasion" VARCHAR(128) NOT NULL DEFAULT 'Bridal/Wedding',
    "item_type" VARCHAR(64) NOT NULL DEFAULT 'General',
    "stock_method" VARCHAR(64) NOT NULL DEFAULT 'Default',
    "used_in_studing" BOOLEAN NOT NULL DEFAULT false,
    "allowed_loss_percent" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "maintain_pc_stock" BOOLEAN NOT NULL DEFAULT true,
    "less_details" BOOLEAN NOT NULL DEFAULT true,
    "add_wstg_polish" BOOLEAN NOT NULL DEFAULT true,
    "polish_percent" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "display_in_sale" BOOLEAN NOT NULL DEFAULT true,
    "display_in_purchase" BOOLEAN NOT NULL DEFAULT true,
    "display_in_karigar" BOOLEAN NOT NULL DEFAULT true,
    "display_in_reports" BOOLEAN NOT NULL DEFAULT true,
    "material" VARCHAR(128) NOT NULL DEFAULT '',
    "plating" VARCHAR(128) NOT NULL DEFAULT '',
    "polish" VARCHAR(128) NOT NULL DEFAULT '',
    "base_metal" VARCHAR(128) NOT NULL DEFAULT '',
    "artificial_stone" VARCHAR(128) NOT NULL DEFAULT '',
    "beads" VARCHAR(128) NOT NULL DEFAULT '',
    "crystal" VARCHAR(128) NOT NULL DEFAULT '',
    "pearl" VARCHAR(128) NOT NULL DEFAULT '',
    "opening_quantity" INTEGER NOT NULL DEFAULT 0,
    "opening_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_value" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "current_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "current_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "current_stock_value" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "reserved_quantity" INTEGER NOT NULL DEFAULT 0,
    "available_quantity" INTEGER NOT NULL DEFAULT 0,
    "minimum_stock" DECIMAL(14,3) NOT NULL DEFAULT 1,
    "maximum_stock" DECIMAL(14,3) NOT NULL DEFAULT 100,
    "reorder_level" INTEGER NOT NULL DEFAULT 5,
    "reorder_quantity" INTEGER NOT NULL DEFAULT 10,
    "warehouse" VARCHAR(255) NOT NULL DEFAULT '',
    "location_id" VARCHAR(64) NOT NULL DEFAULT '',
    "stock_location_id" UUID,
    "supplier" VARCHAR(255) NOT NULL DEFAULT '',
    "supplier_id" UUID,
    "batch_number" VARCHAR(128) NOT NULL DEFAULT '',
    "status" VARCHAR(64) NOT NULL DEFAULT 'In Stock',
    "remark" TEXT NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_sale_date" TIMESTAMPTZ(6),
    "last_purchase_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "movement_id" VARCHAR(128) NOT NULL,
    "lot_id" UUID NOT NULL,
    "product_name" VARCHAR(255) NOT NULL DEFAULT '',
    "sku" VARCHAR(128) NOT NULL DEFAULT '',
    "barcode" VARCHAR(128) NOT NULL DEFAULT '',
    "movement_type" VARCHAR(64) NOT NULL,
    "reference_type" VARCHAR(64) NOT NULL DEFAULT 'MANUAL',
    "reference_id" VARCHAR(128) NOT NULL DEFAULT '',
    "date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "quantity_in" INTEGER NOT NULL DEFAULT 0,
    "quantity_out" INTEGER NOT NULL DEFAULT 0,
    "gross_weight_in" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gross_weight_out" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight_in" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight_out" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_weight_in" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_weight_out" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3),
    "gold_fine_weight" DECIMAL(14,3),
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_value" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "stock_location_id" UUID,
    "location_id" VARCHAR(64) NOT NULL DEFAULT '',
    "location_name" VARCHAR(255) NOT NULL DEFAULT '',
    "batch_id" VARCHAR(128) NOT NULL DEFAULT '',
    "user_id" VARCHAR(128) NOT NULL DEFAULT 'SYSTEM',
    "user_name" VARCHAR(255) NOT NULL DEFAULT 'Admin',
    "remarks" TEXT NOT NULL DEFAULT '',
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_adjustments" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "adjustment_number" VARCHAR(128) NOT NULL,
    "date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lot_id" UUID NOT NULL,
    "product_name" VARCHAR(255) NOT NULL DEFAULT '',
    "sku" VARCHAR(128) NOT NULL DEFAULT '',
    "barcode" VARCHAR(128) NOT NULL DEFAULT '',
    "stock_location_id" UUID,
    "location_id" VARCHAR(64) NOT NULL DEFAULT '',
    "location_name" VARCHAR(255) NOT NULL DEFAULT '',
    "adjustment_type" VARCHAR(32) NOT NULL,
    "system_quantity" INTEGER NOT NULL DEFAULT 0,
    "physical_quantity" INTEGER NOT NULL DEFAULT 0,
    "quantity_diff" INTEGER NOT NULL DEFAULT 0,
    "system_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "physical_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gross_weight_diff" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "system_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "physical_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight_diff" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_value_diff" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "reason" VARCHAR(128) NOT NULL DEFAULT 'Physical Count Correction',
    "remarks" TEXT NOT NULL DEFAULT '',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'Admin',
    "status" VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "transfer_number" VARCHAR(128) NOT NULL,
    "date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "from_stock_location_id" UUID,
    "from_location_id" VARCHAR(64) NOT NULL,
    "from_location_name" VARCHAR(255) NOT NULL,
    "to_stock_location_id" UUID,
    "to_location_id" VARCHAR(64) NOT NULL,
    "to_location_name" VARCHAR(255) NOT NULL,
    "total_quantity" INTEGER NOT NULL DEFAULT 0,
    "total_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_value" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'Admin',
    "approved_by" VARCHAR(255) NOT NULL DEFAULT '',
    "remarks" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_items" (
    "id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "product_name" VARCHAR(255) NOT NULL DEFAULT '',
    "sku" VARCHAR(128) NOT NULL DEFAULT '',
    "barcode" VARCHAR(128) NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_value" DECIMAL(18,2) NOT NULL DEFAULT 0,

    CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "no" VARCHAR(64) NOT NULL,
    "bill_no" VARCHAR(64) NOT NULL DEFAULT '',
    "series" VARCHAR(64) NOT NULL DEFAULT 'ESTIMATE',
    "type" VARCHAR(64) NOT NULL DEFAULT 'Invoice',
    "date" DATE NOT NULL,
    "customer_id" UUID,
    "party" VARCHAR(255) NOT NULL DEFAULT '',
    "party_name" VARCHAR(255) NOT NULL DEFAULT '',
    "contact_person" VARCHAR(255) NOT NULL DEFAULT '',
    "phone" VARCHAR(64) NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "firm_name" VARCHAR(255) NOT NULL DEFAULT '',
    "taxable" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "old_gold" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "round_off" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "gst" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "cash_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "online_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "online_type" VARCHAR(64) NOT NULL DEFAULT '',
    "today_metal_rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "today_metal_type" VARCHAR(32) NOT NULL DEFAULT 'Gold',
    "balance_due" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "ewb" VARCHAR(64) NOT NULL DEFAULT '—',
    "status" VARCHAR(64) NOT NULL DEFAULT 'Unpaid',
    "add_sundry_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "less_sundry_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "rate_diff_sundry_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "round_off_sundry_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "customer_snapshot" JSONB,
    "customer_balance_snapshot" JSONB,
    "extra_metadata" JSONB,
    "narration" TEXT NOT NULL DEFAULT '',
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_reason" TEXT NOT NULL DEFAULT '',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_items" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "lot_id" UUID,
    "line_order" INTEGER NOT NULL DEFAULT 0,
    "line_type" VARCHAR(16) NOT NULL DEFAULT 'S',
    "lot_code" VARCHAR(128) NOT NULL DEFAULT '',
    "item_name" VARCHAR(255) NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "stamp" VARCHAR(64) NOT NULL DEFAULT '22K',
    "unit" VARCHAR(32) NOT NULL DEFAULT 'Gm',
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "wstg" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "fine_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "labour_rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "labour_on" VARCHAR(16) NOT NULL DEFAULT 'Wt',
    "other_charges" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "remark" TEXT NOT NULL DEFAULT '',
    "raw_data" JSONB,

    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_settlements" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "settlement_category" VARCHAR(32) NOT NULL,
    "metal_type" VARCHAR(32) NOT NULL DEFAULT 'Gold',
    "item" VARCHAR(255) NOT NULL DEFAULT '',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "touch" DECIMAL(8,3) NOT NULL DEFAULT 100,
    "wstg" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "fine_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "fine_silver" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "vno" VARCHAR(64) NOT NULL DEFAULT '',
    "settlement_date" VARCHAR(32) NOT NULL DEFAULT '',
    "is_converted_from_cash" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT NOT NULL DEFAULT '',
    "raw_data" JSONB,

    CONSTRAINT "invoice_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "no" VARCHAR(64) NOT NULL,
    "series" VARCHAR(64) NOT NULL DEFAULT 'PURCHASE M',
    "date" DATE NOT NULL,
    "bill_no" VARCHAR(64) NOT NULL DEFAULT '',
    "supplier_id" UUID,
    "supplier" VARCHAR(255) NOT NULL,
    "party_details" JSONB,
    "narration" TEXT NOT NULL DEFAULT '',
    "is_final_voucher" BOOLEAN NOT NULL DEFAULT true,
    "item_name" VARCHAR(512) NOT NULL DEFAULT 'Inward Bullion Stock',
    "metal" VARCHAR(64) NOT NULL DEFAULT 'Gold',
    "purity" VARCHAR(64) NOT NULL DEFAULT '916 (22K)',
    "weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "fine_gold_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "issued_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "remaining_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "sundry_charges" JSONB,
    "tax_details" JSONB,
    "previous_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "closing_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "paid_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "pending_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "payment_status" VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
    "payment_mode" VARCHAR(64) NOT NULL DEFAULT 'CASH',
    "payment_account" VARCHAR(128) NOT NULL DEFAULT 'CASH',
    "payment_remarks" TEXT NOT NULL DEFAULT '',
    "stage" VARCHAR(64) NOT NULL DEFAULT 'Bullion Inward',
    "status" VARCHAR(64) NOT NULL DEFAULT 'Approved',
    "jobwork_refs" JSONB,
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_reason" TEXT NOT NULL DEFAULT '',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" UUID NOT NULL,
    "purchase_order_id" UUID NOT NULL,
    "lot_id" UUID,
    "line_order" INTEGER NOT NULL DEFAULT 0,
    "item_name" VARCHAR(255) NOT NULL,
    "stamp" VARCHAR(64) NOT NULL DEFAULT '22K',
    "remarks" TEXT NOT NULL DEFAULT '',
    "qty" INTEGER NOT NULL DEFAULT 1,
    "unit" VARCHAR(32) NOT NULL DEFAULT 'Gm',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "wstg" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "gold_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "labour_rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "on" VARCHAR(16) NOT NULL DEFAULT 'Wt',
    "other_charges" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "discount_percent" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(18,2) NOT NULL DEFAULT 0,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_metal_settlements" (
    "id" UUID NOT NULL,
    "purchase_order_id" UUID NOT NULL,
    "settlement_category" VARCHAR(32) NOT NULL,
    "bhav_type" VARCHAR(32) NOT NULL DEFAULT 'Purchase',
    "metal_type" VARCHAR(32) NOT NULL DEFAULT 'GOLD',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 100,
    "fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "narration" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "purchase_metal_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobworks" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_no" VARCHAR(64) NOT NULL,
    "karigar_id" UUID NOT NULL,
    "karigar_name" VARCHAR(255) NOT NULL,
    "karigar1_role" VARCHAR(128) NOT NULL DEFAULT 'Casting & Moulding',
    "karigar1_instruction" TEXT NOT NULL DEFAULT '',
    "karigar2_id" VARCHAR(128) NOT NULL DEFAULT '',
    "karigar2_name" VARCHAR(255) NOT NULL DEFAULT '',
    "karigar2_role" VARCHAR(128) NOT NULL DEFAULT 'Setting & Stone Work',
    "karigar2_instruction" TEXT NOT NULL DEFAULT '',
    "karigar3_id" VARCHAR(128) NOT NULL DEFAULT '',
    "karigar3_name" VARCHAR(255) NOT NULL DEFAULT '',
    "karigar3_role" VARCHAR(128) NOT NULL DEFAULT 'Polishing & Hallmarking',
    "karigar3_instruction" TEXT NOT NULL DEFAULT '',
    "purchase_order_id" UUID,
    "purchase_ref_no" VARCHAR(64) NOT NULL DEFAULT '',
    "target_purity" VARCHAR(64) NOT NULL DEFAULT '22K (91.6%)',
    "item_name" VARCHAR(255) NOT NULL,
    "fine_gold_issued" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "issue_date" DATE NOT NULL,
    "expected_date" VARCHAR(32) NOT NULL DEFAULT '',
    "status" VARCHAR(64) NOT NULL DEFAULT 'Issued / In Production',
    "current_stage" INTEGER NOT NULL DEFAULT 1,
    "source_lot_id" UUID,
    "current_karigar_id" UUID,
    "current_karigar_name" VARCHAR(255) NOT NULL DEFAULT '',
    "current_job_material_gross" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "current_job_material_fine" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "touch_purity" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "labour_percentage" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "fine_gold_returned" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "wastage" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "return_date" VARCHAR(32) NOT NULL DEFAULT '',
    "saved_lot_id" UUID,
    "pure_gold_issued" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stage1_metal_added" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stage1_touch" DECIMAL(8,3) NOT NULL DEFAULT 99.5,
    "stage1_labour" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "stage2_metal_added" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stage2_touch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "stage2_labour" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "stage3_grams_subtracted" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stage3_metal_added" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stage3_touch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "stage3_labour" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "returned_scrap_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "returned_scrap_purity" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "original_gold_left_with_karigar" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "huid_details" JSONB,
    "labour_billing" JSONB,
    "reconciliation" JSONB,
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "jobworks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobwork_stages" (
    "id" UUID NOT NULL,
    "jobwork_id" UUID NOT NULL,
    "stage_no" INTEGER NOT NULL,
    "stage_name" VARCHAR(128) NOT NULL DEFAULT 'Casting',
    "karigar_id" UUID NOT NULL,
    "karigar_name" VARCHAR(255) NOT NULL,
    "received_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "added_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "subtracted_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "loss_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "forwarded_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "fine_gold_forwarded" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "khata_impact" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "received_at" VARCHAR(64) NOT NULL DEFAULT '',
    "forwarded_at" VARCHAR(64) NOT NULL DEFAULT '',
    "status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    "remarks" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "jobwork_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobwork_stage_challans" (
    "id" UUID NOT NULL,
    "jobwork_id" UUID NOT NULL,
    "challan_no" VARCHAR(64) NOT NULL,
    "stage_no" INTEGER NOT NULL DEFAULT 1,
    "from_karigar_id" VARCHAR(128) NOT NULL DEFAULT '',
    "from_karigar_name" VARCHAR(255) NOT NULL DEFAULT '',
    "to_karigar_id" VARCHAR(128) NOT NULL DEFAULT '',
    "to_karigar_name" VARCHAR(255) NOT NULL DEFAULT '',
    "stage_role" VARCHAR(128) NOT NULL DEFAULT 'Casting',
    "gross_weight_sent" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight_sent" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "touch_purity" DECIMAL(8,3) NOT NULL DEFAULT 91.6,
    "fine_gold_equivalent" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "issued_date" VARCHAR(32) NOT NULL DEFAULT '',
    "status" VARCHAR(64) NOT NULL DEFAULT 'Handed Over',
    "remarks" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "jobwork_stage_challans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobwork_stones" (
    "id" UUID NOT NULL,
    "jobwork_id" UUID NOT NULL,
    "stone_type" VARCHAR(64) NOT NULL DEFAULT 'CZ',
    "total_pcs_issued" INTEGER NOT NULL DEFAULT 0,
    "total_pcs_set" INTEGER NOT NULL DEFAULT 0,
    "pcs_broken" INTEGER NOT NULL DEFAULT 0,
    "weight_gms" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_rate_per_pc" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_stone_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,

    CONSTRAINT "jobwork_stones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "karigar_vouchers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "voucher_type" VARCHAR(16) NOT NULL,
    "series" VARCHAR(64) NOT NULL DEFAULT 'STK ISSUE M',
    "bill_no" VARCHAR(64) NOT NULL,
    "date" DATE NOT NULL,
    "karigar_id" UUID NOT NULL,
    "karigar_name" VARCHAR(255) NOT NULL,
    "group_name" VARCHAR(64) NOT NULL DEFAULT 'KARIGAR',
    "is_final_voucher" BOOLEAN NOT NULL DEFAULT true,
    "is_pending_stage" BOOLEAN NOT NULL DEFAULT false,
    "stage_status" VARCHAR(32) NOT NULL DEFAULT 'NONE',
    "narration" TEXT NOT NULL DEFAULT '',
    "total_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_diamond_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_diamond_pcs" INTEGER NOT NULL DEFAULT 0,
    "total_fine_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total_labour" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "last_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_dia_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "closing_dia_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "opening_dia_pcs" INTEGER NOT NULL DEFAULT 0,
    "closing_dia_pcs" INTEGER NOT NULL DEFAULT 0,
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "karigar_vouchers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "karigar_voucher_items" (
    "id" UUID NOT NULL,
    "voucher_id" UUID NOT NULL,
    "source_lot_id" UUID,
    "source_lot_code" VARCHAR(128) NOT NULL DEFAULT '',
    "tag_no" VARCHAR(128) NOT NULL DEFAULT '',
    "item_name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(128) NOT NULL DEFAULT 'Gold Jewellery',
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "remarks" TEXT NOT NULL DEFAULT '',
    "stamp" VARCHAR(64) NOT NULL DEFAULT '',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "less_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "wastage" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "diamond_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "labour" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "calc_on" VARCHAR(16) NOT NULL DEFAULT 'Wt',
    "fine_gold" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "total" DECIMAL(18,2) NOT NULL DEFAULT 0,

    CONSTRAINT "karigar_voucher_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "karigar_metal_ledger" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "karigar_id" UUID NOT NULL,
    "karigar_name" VARCHAR(255) NOT NULL,
    "job_id" UUID,
    "job_number" VARCHAR(64) NOT NULL DEFAULT '',
    "voucher_id" UUID,
    "voucher_no" VARCHAR(64) NOT NULL,
    "transaction_type" VARCHAR(64) NOT NULL,
    "direction" VARCHAR(16) NOT NULL DEFAULT 'NONE',
    "metal_type" VARCHAR(32) NOT NULL DEFAULT 'Gold',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tunch" DECIMAL(8,3) NOT NULL DEFAULT 99.9,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "previous_khata_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "khata_balance_after" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "previous_job_material_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "job_material_balance_after" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reference_transaction_id" VARCHAR(128) NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "karigar_metal_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "voucher" VARCHAR(128) NOT NULL DEFAULT '',
    "vno" VARCHAR(128) NOT NULL DEFAULT '',
    "party_type" VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER',
    "customer_id" UUID,
    "supplier_id" UUID,
    "karigar_id" UUID,
    "expense_head_id" UUID,
    "party_id" VARCHAR(128) NOT NULL DEFAULT '',
    "party" VARCHAR(255) NOT NULL DEFAULT '',
    "account" VARCHAR(255) NOT NULL DEFAULT '',
    "particulars" TEXT NOT NULL DEFAULT '',
    "debit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "balance_type" VARCHAR(32) NOT NULL DEFAULT 'Settled',
    "voucher_type" VARCHAR(64) NOT NULL DEFAULT 'Journal Voucher',
    "payment_mode" VARCHAR(64) NOT NULL DEFAULT 'Cash',
    "reference_no" VARCHAR(128) NOT NULL DEFAULT '',
    "linked_invoice_id" UUID,
    "linked_invoice_no" VARCHAR(64) NOT NULL DEFAULT '',
    "linked_purchase_order_id" UUID,
    "metal_type" VARCHAR(32) NOT NULL DEFAULT 'Cash',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "purity" DECIMAL(8,3) NOT NULL DEFAULT 100,
    "fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate_per_gram" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "gold_debit" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gold_credit" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gold_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "gold_balance_type" VARCHAR(32) NOT NULL DEFAULT 'Gold Settled',
    "silver_debit" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_credit" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_balance" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_balance_type" VARCHAR(32) NOT NULL DEFAULT 'Silver Settled',
    "silver_gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "silver_touch" DECIMAL(8,3) NOT NULL DEFAULT 100,
    "silver_rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "source_type" VARCHAR(64) NOT NULL DEFAULT '',
    "source_id" VARCHAR(128) NOT NULL DEFAULT '',
    "settlement_id" VARCHAR(128) NOT NULL DEFAULT '',
    "settlement_details" JSONB,
    "reversal_of_transaction_id" UUID,
    "reversal_reason" TEXT NOT NULL DEFAULT '',
    "is_reversed" BOOLEAN NOT NULL DEFAULT false,
    "reversed_at" TIMESTAMPTZ(6),
    "reversed_by" VARCHAR(255) NOT NULL DEFAULT '',
    "is_opening_balance" BOOLEAN NOT NULL DEFAULT false,
    "item_details" JSONB,
    "extra_metadata" JSONB,
    "notes" TEXT NOT NULL DEFAULT '',
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_reason" TEXT NOT NULL DEFAULT '',
    "created_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "updated_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "audit_trail" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_invoice_allocations" (
    "id" UUID NOT NULL,
    "ledger_entry_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "allocated_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "allocated_gold_fine" DECIMAL(14,3) NOT NULL DEFAULT 0,

    CONSTRAINT "ledger_invoice_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "universal_ledger_entries" (
    "id" UUID NOT NULL,
    "transaction_id" VARCHAR(128) NOT NULL,
    "tenant_id" UUID NOT NULL,
    "branch_id" VARCHAR(64) NOT NULL DEFAULT 'MAIN',
    "shop_id" VARCHAR(64) NOT NULL DEFAULT 'SHOP-1',
    "module" VARCHAR(64) NOT NULL,
    "sub_module" VARCHAR(64) NOT NULL DEFAULT '',
    "transaction_type" VARCHAR(64) NOT NULL,
    "transaction_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "date_str" VARCHAR(32) NOT NULL DEFAULT '',
    "reference_type" VARCHAR(64) NOT NULL DEFAULT '',
    "reference_id" VARCHAR(128) NOT NULL DEFAULT '',
    "reference_number" VARCHAR(128) NOT NULL DEFAULT '',
    "party_type" VARCHAR(64) NOT NULL DEFAULT 'System',
    "party_id" VARCHAR(128) NOT NULL DEFAULT '',
    "party_name" VARCHAR(255) NOT NULL DEFAULT '',
    "from_party_id" VARCHAR(128) NOT NULL DEFAULT '',
    "from_party_name" VARCHAR(255) NOT NULL DEFAULT '',
    "to_party_id" VARCHAR(128) NOT NULL DEFAULT '',
    "to_party_name" VARCHAR(255) NOT NULL DEFAULT '',
    "product_id" VARCHAR(128) NOT NULL DEFAULT '',
    "product_name" VARCHAR(255) NOT NULL DEFAULT '',
    "category" VARCHAR(128) NOT NULL DEFAULT '',
    "sku" VARCHAR(128) NOT NULL DEFAULT '',
    "barcode" VARCHAR(128) NOT NULL DEFAULT '',
    "location_id" VARCHAR(64) NOT NULL DEFAULT 'MAIN_VAULT',
    "location_name" VARCHAR(255) NOT NULL DEFAULT 'Main Vault',
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "unit" VARCHAR(32) NOT NULL DEFAULT 'Pcs',
    "gross_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "stone_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "net_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "purity" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "making_charge" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "wastage" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "tax" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "previous_balance_qty" INTEGER NOT NULL DEFAULT 0,
    "in_quantity" INTEGER NOT NULL DEFAULT 0,
    "out_quantity" INTEGER NOT NULL DEFAULT 0,
    "balance_quantity" INTEGER NOT NULL DEFAULT 0,
    "previous_balance_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "in_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "out_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "balance_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "previous_balance_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "in_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "out_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "balance_fine_weight" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "previous_balance_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "debit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "balance_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "balance_type" VARCHAR(32) NOT NULL DEFAULT 'Settled',
    "performed_by" VARCHAR(255) NOT NULL DEFAULT 'System Admin',
    "performed_by_user_id" VARCHAR(128) NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "remarks" TEXT NOT NULL DEFAULT '',
    "status" VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_reason" TEXT NOT NULL DEFAULT '',
    "reversal_transaction_id" VARCHAR(128) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "universal_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_code_key" ON "tenants"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_karigar_id_key" ON "users"("karigar_id");

-- CreateIndex
CREATE INDEX "users_tenant_id_role_idx" ON "users"("tenant_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_username_key" ON "users"("tenant_id", "username");

-- CreateIndex
CREATE INDEX "stock_locations_tenant_id_is_active_idx" ON "stock_locations"("tenant_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_tenant_id_location_id_key" ON "stock_locations"("tenant_id", "location_id");

-- CreateIndex
CREATE UNIQUE INDEX "metal_rates_tenant_id_metal_key" ON "metal_rates"("tenant_id", "metal");

-- CreateIndex
CREATE UNIQUE INDEX "document_sequences_tenant_id_prefix_period_key_key" ON "document_sequences"("tenant_id", "prefix", "period_key");

-- CreateIndex
CREATE INDEX "notifications_tenant_id_created_at_idx" ON "notifications"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_timestamp_idx" ON "audit_logs"("tenant_id", "timestamp" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_module_action_idx" ON "audit_logs"("tenant_id", "module", "action");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_record_id_idx" ON "audit_logs"("tenant_id", "record_id");

-- CreateIndex
CREATE INDEX "customers_tenant_id_name_idx" ON "customers"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "customers_tenant_id_phone_idx" ON "customers"("tenant_id", "phone");

-- CreateIndex
CREATE INDEX "customers_tenant_id_group_idx" ON "customers"("tenant_id", "group");

-- CreateIndex
CREATE INDEX "customers_tenant_id_is_active_created_at_idx" ON "customers"("tenant_id", "is_active", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "customers_tenant_id_code_key" ON "customers"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "expense_heads_tenant_id_code_key" ON "expense_heads"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "expense_heads_tenant_id_name_key" ON "expense_heads"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "suppliers_tenant_id_name_idx" ON "suppliers"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "suppliers_tenant_id_is_active_created_at_idx" ON "suppliers"("tenant_id", "is_active", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_tenant_id_code_key" ON "suppliers"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "karigars_tenant_id_is_sub_supplier_idx" ON "karigars"("tenant_id", "is_sub_supplier");

-- CreateIndex
CREATE INDEX "karigars_tenant_id_is_active_created_at_idx" ON "karigars"("tenant_id", "is_active", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "karigars_tenant_id_code_key" ON "karigars"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "inventory_lots_tenant_id_barcode_idx" ON "inventory_lots"("tenant_id", "barcode");

-- CreateIndex
CREATE INDEX "inventory_lots_tenant_id_sku_idx" ON "inventory_lots"("tenant_id", "sku");

-- CreateIndex
CREATE INDEX "inventory_lots_tenant_id_category_idx" ON "inventory_lots"("tenant_id", "category");

-- CreateIndex
CREATE INDEX "inventory_lots_tenant_id_is_active_status_idx" ON "inventory_lots"("tenant_id", "is_active", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_lots_tenant_id_lot_key" ON "inventory_lots"("tenant_id", "lot");

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_lot_id_date_idx" ON "stock_movements"("tenant_id", "lot_id", "date");

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_movement_type_date_idx" ON "stock_movements"("tenant_id", "movement_type", "date" DESC);

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_reference_type_reference_id_idx" ON "stock_movements"("tenant_id", "reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_tenant_id_movement_id_key" ON "stock_movements"("tenant_id", "movement_id");

-- CreateIndex
CREATE INDEX "stock_adjustments_tenant_id_lot_id_idx" ON "stock_adjustments"("tenant_id", "lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_adjustments_tenant_id_adjustment_number_key" ON "stock_adjustments"("tenant_id", "adjustment_number");

-- CreateIndex
CREATE INDEX "stock_transfers_tenant_id_status_idx" ON "stock_transfers"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_tenant_id_transfer_number_key" ON "stock_transfers"("tenant_id", "transfer_number");

-- CreateIndex
CREATE INDEX "stock_transfer_items_transfer_id_idx" ON "stock_transfer_items"("transfer_id");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_customer_id_date_idx" ON "invoices"("tenant_id", "customer_id", "date");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_is_cancelled_created_at_idx" ON "invoices"("tenant_id", "is_cancelled", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_no_key" ON "invoices"("tenant_id", "no");

-- CreateIndex
CREATE INDEX "invoice_items_invoice_id_idx" ON "invoice_items"("invoice_id");

-- CreateIndex
CREATE INDEX "invoice_settlements_invoice_id_settlement_category_idx" ON "invoice_settlements"("invoice_id", "settlement_category");

-- CreateIndex
CREATE INDEX "purchase_orders_tenant_id_supplier_id_date_idx" ON "purchase_orders"("tenant_id", "supplier_id", "date");

-- CreateIndex
CREATE INDEX "purchase_orders_tenant_id_status_series_idx" ON "purchase_orders"("tenant_id", "status", "series");

-- CreateIndex
CREATE INDEX "purchase_orders_tenant_id_is_cancelled_created_at_idx" ON "purchase_orders"("tenant_id", "is_cancelled", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_tenant_id_no_key" ON "purchase_orders"("tenant_id", "no");

-- CreateIndex
CREATE INDEX "purchase_order_items_purchase_order_id_idx" ON "purchase_order_items"("purchase_order_id");

-- CreateIndex
CREATE INDEX "purchase_metal_settlements_purchase_order_id_idx" ON "purchase_metal_settlements"("purchase_order_id");

-- CreateIndex
CREATE INDEX "jobworks_tenant_id_karigar_id_status_idx" ON "jobworks"("tenant_id", "karigar_id", "status");

-- CreateIndex
CREATE INDEX "jobworks_tenant_id_is_cancelled_created_at_idx" ON "jobworks"("tenant_id", "is_cancelled", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "jobworks_tenant_id_job_no_key" ON "jobworks"("tenant_id", "job_no");

-- CreateIndex
CREATE INDEX "jobwork_stages_jobwork_id_stage_no_idx" ON "jobwork_stages"("jobwork_id", "stage_no");

-- CreateIndex
CREATE INDEX "jobwork_stage_challans_jobwork_id_idx" ON "jobwork_stage_challans"("jobwork_id");

-- CreateIndex
CREATE INDEX "jobwork_stones_jobwork_id_idx" ON "jobwork_stones"("jobwork_id");

-- CreateIndex
CREATE INDEX "karigar_vouchers_tenant_id_karigar_id_voucher_type_idx" ON "karigar_vouchers"("tenant_id", "karigar_id", "voucher_type");

-- CreateIndex
CREATE INDEX "karigar_vouchers_tenant_id_is_cancelled_created_at_idx" ON "karigar_vouchers"("tenant_id", "is_cancelled", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "karigar_vouchers_tenant_id_bill_no_key" ON "karigar_vouchers"("tenant_id", "bill_no");

-- CreateIndex
CREATE INDEX "karigar_voucher_items_voucher_id_idx" ON "karigar_voucher_items"("voucher_id");

-- CreateIndex
CREATE INDEX "karigar_metal_ledger_tenant_id_karigar_id_created_at_idx" ON "karigar_metal_ledger"("tenant_id", "karigar_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "karigar_metal_ledger_tenant_id_job_number_idx" ON "karigar_metal_ledger"("tenant_id", "job_number");

-- CreateIndex
CREATE INDEX "karigar_metal_ledger_tenant_id_voucher_no_idx" ON "karigar_metal_ledger"("tenant_id", "voucher_no");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_date_created_at_idx" ON "ledger_entries"("tenant_id", "date", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_party_id_idx" ON "ledger_entries"("tenant_id", "party_id");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_customer_id_idx" ON "ledger_entries"("tenant_id", "customer_id");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_supplier_id_idx" ON "ledger_entries"("tenant_id", "supplier_id");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_karigar_id_idx" ON "ledger_entries"("tenant_id", "karigar_id");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_party_idx" ON "ledger_entries"("tenant_id", "party");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_voucher_idx" ON "ledger_entries"("tenant_id", "voucher");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_source_type_source_id_idx" ON "ledger_entries"("tenant_id", "source_type", "source_id");

-- CreateIndex
CREATE INDEX "ledger_entries_tenant_id_settlement_id_idx" ON "ledger_entries"("tenant_id", "settlement_id");

-- CreateIndex
CREATE INDEX "ledger_invoice_allocations_invoice_id_idx" ON "ledger_invoice_allocations"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_invoice_allocations_ledger_entry_id_invoice_id_key" ON "ledger_invoice_allocations"("ledger_entry_id", "invoice_id");

-- CreateIndex
CREATE INDEX "universal_ledger_entries_tenant_id_module_transaction_date_idx" ON "universal_ledger_entries"("tenant_id", "module", "transaction_date" DESC);

-- CreateIndex
CREATE INDEX "universal_ledger_entries_tenant_id_party_id_transaction_dat_idx" ON "universal_ledger_entries"("tenant_id", "party_id", "transaction_date" DESC);

-- CreateIndex
CREATE INDEX "universal_ledger_entries_tenant_id_product_id_transaction_d_idx" ON "universal_ledger_entries"("tenant_id", "product_id", "transaction_date" DESC);

-- CreateIndex
CREATE INDEX "universal_ledger_entries_tenant_id_reference_type_reference_idx" ON "universal_ledger_entries"("tenant_id", "reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "universal_ledger_entries_tenant_id_transaction_id_key" ON "universal_ledger_entries"("tenant_id", "transaction_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metal_rates" ADD CONSTRAINT "metal_rates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_sequences" ADD CONSTRAINT "document_sequences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_heads" ADD CONSTRAINT "expense_heads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigars" ADD CONSTRAINT "karigars_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigars" ADD CONSTRAINT "karigars_parent_supplier_id_fkey" FOREIGN KEY ("parent_supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "stock_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "stock_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "stock_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_from_stock_location_id_fkey" FOREIGN KEY ("from_stock_location_id") REFERENCES "stock_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_to_stock_location_id_fkey" FOREIGN KEY ("to_stock_location_id") REFERENCES "stock_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_settlements" ADD CONSTRAINT "invoice_settlements_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_metal_settlements" ADD CONSTRAINT "purchase_metal_settlements_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_current_karigar_id_fkey" FOREIGN KEY ("current_karigar_id") REFERENCES "karigars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_source_lot_id_fkey" FOREIGN KEY ("source_lot_id") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobworks" ADD CONSTRAINT "jobworks_saved_lot_id_fkey" FOREIGN KEY ("saved_lot_id") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobwork_stages" ADD CONSTRAINT "jobwork_stages_jobwork_id_fkey" FOREIGN KEY ("jobwork_id") REFERENCES "jobworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobwork_stages" ADD CONSTRAINT "jobwork_stages_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobwork_stage_challans" ADD CONSTRAINT "jobwork_stage_challans_jobwork_id_fkey" FOREIGN KEY ("jobwork_id") REFERENCES "jobworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobwork_stones" ADD CONSTRAINT "jobwork_stones_jobwork_id_fkey" FOREIGN KEY ("jobwork_id") REFERENCES "jobworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_vouchers" ADD CONSTRAINT "karigar_vouchers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_vouchers" ADD CONSTRAINT "karigar_vouchers_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_voucher_items" ADD CONSTRAINT "karigar_voucher_items_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "karigar_vouchers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_voucher_items" ADD CONSTRAINT "karigar_voucher_items_source_lot_id_fkey" FOREIGN KEY ("source_lot_id") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_metal_ledger" ADD CONSTRAINT "karigar_metal_ledger_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_metal_ledger" ADD CONSTRAINT "karigar_metal_ledger_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_metal_ledger" ADD CONSTRAINT "karigar_metal_ledger_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobworks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "karigar_metal_ledger" ADD CONSTRAINT "karigar_metal_ledger_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "karigar_vouchers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_karigar_id_fkey" FOREIGN KEY ("karigar_id") REFERENCES "karigars"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_expense_head_id_fkey" FOREIGN KEY ("expense_head_id") REFERENCES "expense_heads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_linked_invoice_id_fkey" FOREIGN KEY ("linked_invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_linked_purchase_order_id_fkey" FOREIGN KEY ("linked_purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_reversal_of_transaction_id_fkey" FOREIGN KEY ("reversal_of_transaction_id") REFERENCES "ledger_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_invoice_allocations" ADD CONSTRAINT "ledger_invoice_allocations_ledger_entry_id_fkey" FOREIGN KEY ("ledger_entry_id") REFERENCES "ledger_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_invoice_allocations" ADD CONSTRAINT "ledger_invoice_allocations_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "universal_ledger_entries" ADD CONSTRAINT "universal_ledger_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
