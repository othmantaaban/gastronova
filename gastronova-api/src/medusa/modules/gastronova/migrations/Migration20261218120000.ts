import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_record" add column if not exists "payment_status" text check ("payment_status" in ('unpaid', 'paid')) not null default 'unpaid';`);
    this.addSql(`alter table if exists "order_record" add column if not exists "paid_at" timestamptz null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_payment_status" ON "order_record" ("payment_status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_order_record_payment_status";`);
    this.addSql(`alter table if exists "order_record" drop column if exists "paid_at";`);
    this.addSql(`alter table if exists "order_record" drop column if exists "payment_status";`);
  }

}
