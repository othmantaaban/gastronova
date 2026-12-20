import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261207233841 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "password_reset_token" drop constraint if exists "password_reset_token_token_hash_unique";`);
    this.addSql(`alter table if exists "order_record" drop constraint if exists "order_record_order_id_unique";`);
    this.addSql(`alter table if exists "mould_compatibility" drop constraint if exists "mould_compatibility_mould_product_id_machine_product_id_unique";`);
    this.addSql(`alter table if exists "client_profile" drop constraint if exists "client_profile_customer_id_unique";`);
    this.addSql(`alter table if exists "auth_session" drop constraint if exists "auth_session_jti_unique";`);
    this.addSql(`create table if not exists "auth_session" ("id" text not null, "jti" text not null, "family_id" text not null, "actor_id" text not null, "actor_type" text check ("actor_type" in ('user', 'customer')) not null, "role" text check ("role" in ('admin', 'staff', 'client')) not null, "auth_identity_id" text not null, "expires_at" timestamptz not null, "revoked_at" timestamptz null, "user_agent" text null, "ip" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "auth_session_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auth_session_deleted_at" ON "auth_session" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_auth_session_jti_unique" ON "auth_session" ("jti") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auth_session_family_id" ON "auth_session" ("family_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auth_session_actor_id" ON "auth_session" ("actor_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "client_profile" ("id" text not null, "customer_id" text not null, "auth_identity_id" text null, "tax_id" text null, "preferred_language" text not null default 'en', "preferred_currency" text not null default 'eur', "status" text check ("status" in ('active', 'archived')) not null default 'active', "tags" text[] not null default '{}', "notes" text null, "notification_preferences" jsonb not null default '{"order_updates":true,"promotions":false,"product_news":false}', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "client_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_client_profile_deleted_at" ON "client_profile" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_client_profile_customer_id_unique" ON "client_profile" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_client_profile_status" ON "client_profile" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "mould_compatibility" ("id" text not null, "mould_product_id" text not null, "machine_product_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "mould_compatibility_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mould_compatibility_deleted_at" ON "mould_compatibility" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mould_compatibility_mould_product_id_machine_product_id_unique" ON "mould_compatibility" ("mould_product_id", "machine_product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mould_compatibility_machine_product_id" ON "mould_compatibility" ("machine_product_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_record" ("id" text not null, "order_id" text not null, "display_id" integer null, "customer_id" text not null, "email" text not null, "status" text check ("status" in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')) not null default 'pending', "currency_code" text not null, "subtotal" real not null, "shipping_total" real not null default 0, "total" real not null, "items" jsonb not null, "shipping_address" jsonb null, "billing_address" jsonb null, "customer_note" text null, "tracking_number" text null, "carrier" text null, "stock_restored" boolean not null default false, "placed_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_record_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_deleted_at" ON "order_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_record_order_id_unique" ON "order_record" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_customer_id" ON "order_record" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_status" ON "order_record" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_record_placed_at" ON "order_record" ("placed_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_status_event" ("id" text not null, "order_id" text not null, "from_status" text null, "to_status" text not null, "note" text null, "actor_id" text null, "actor_role" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_status_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_status_event_deleted_at" ON "order_status_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_status_event_order_id" ON "order_status_event" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "password_reset_token" ("id" text not null, "token_hash" text not null, "email" text not null, "expires_at" timestamptz not null, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "password_reset_token_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_password_reset_token_deleted_at" ON "password_reset_token" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_password_reset_token_token_hash_unique" ON "password_reset_token" ("token_hash") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_password_reset_token_email" ON "password_reset_token" ("email") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "auth_session" cascade;`);

    this.addSql(`drop table if exists "client_profile" cascade;`);

    this.addSql(`drop table if exists "mould_compatibility" cascade;`);

    this.addSql(`drop table if exists "order_record" cascade;`);

    this.addSql(`drop table if exists "order_status_event" cascade;`);

    this.addSql(`drop table if exists "password_reset_token" cascade;`);
  }

}
