-- Normalized multi-vendor orders, line items, and live status history.
-- Kept distinct from legacy empty public.customer_orders so existing schemas are unaffected.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  checkout_group_id uuid not null,
  order_number text not null unique,
  customer_id uuid not null references public.users(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(user_id) on delete restrict,
  seller_name text not null,
  seller_slug text not null,
  status text not null default 'PLACED'
    check (status in ('PLACED', 'PACKING', 'READY_FOR_PICKUP', 'SHIPPED', 'COMPLETED', 'CANCELLED')),
  fulfillment text not null check (fulfillment in ('courier', 'pickup')),
  payment_method text not null check (payment_method in ('card', 'cash_on_delivery', 'pay_on_pickup')),
  payment_status text not null default 'PENDING' check (payment_status in ('PAID', 'PENDING')),
  currency text not null default 'USD',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  packaging_cents integer not null default 0 check (packaging_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  coupon_code text,
  notes text not null default '',
  delivery_address jsonb,
  pickup_details jsonb,
  cancel_reason text,
  stock_restored_at timestamptz,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_customer_placed on public.orders(customer_id, placed_at desc);
create index if not exists idx_orders_vendor_placed on public.orders(vendor_id, placed_at desc);
create index if not exists idx_orders_checkout_group on public.orders(checkout_group_id);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_subtitle text not null default '',
  image_url text,
  category text not null default '',
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order on public.order_items(order_id);

create table if not exists public.order_status_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null
    check (status in ('PLACED', 'PACKING', 'READY_FOR_PICKUP', 'SHIPPED', 'COMPLETED', 'CANCELLED')),
  note text not null default '',
  actor_role text not null check (actor_role in ('CUSTOMER', 'VENDOR', 'SYSTEM')),
  created_at timestamptz not null default now()
);

create index if not exists idx_order_status_events_order on public.order_status_events(order_id, created_at asc);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_events enable row level security;

revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;
revoke all on public.order_status_events from anon, authenticated;
