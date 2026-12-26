-- Apply after 001-010 using the team's Supabase SQL migration workflow.
begin;

-- Vendor payout accounts & transfer cadence settings
create table if not exists public.vendor_payout_accounts (
  vendor_id uuid primary key references public.vendor_profiles(user_id) on delete cascade,
  bank_name text not null default 'Silicon Valley Bank',
  account_holder text not null,
  account_last4 text not null default '6192'
    constraint vendor_payout_accounts_last4_check check (account_last4 ~ '^[0-9]{4}$'),
  routing_last4 text not null default '0210'
    constraint vendor_payout_accounts_routing_check check (routing_last4 ~ '^[0-9]{4}$'),
  schedule text not null default 'weekly'
    constraint vendor_payout_accounts_schedule_check check (schedule in ('daily', 'weekly', 'monthly')),
  updated_at timestamptz not null default now()
);

-- Vendor payout disbursements ledger (all amounts in USD cents)
create table if not exists public.vendor_payouts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(user_id) on delete cascade,
  reference text not null unique,
  destination text not null,
  speed text not null default 'standard'
    constraint vendor_payouts_speed_check check (speed in ('standard', 'express')),
  status text not null default 'Settled'
    constraint vendor_payouts_status_check check (status in ('Settled', 'Processing', 'Scheduled')),
  gross_sales_cents integer not null constraint vendor_payouts_gross_check check (gross_sales_cents >= 0),
  platform_fees_cents integer not null constraint vendor_payouts_platform_fee_check check (platform_fees_cents >= 0),
  transfer_amount_cents integer not null constraint vendor_payouts_transfer_check check (transfer_amount_cents >= 0),
  processing_fee_cents integer not null default 0 constraint vendor_payouts_proc_fee_check check (processing_fee_cents >= 0),
  net_transfer_cents integer not null constraint vendor_payouts_net_check check (net_transfer_cents >= 0),
  order_count integer not null default 0 constraint vendor_payouts_order_count_check check (order_count >= 0),
  order_numbers jsonb not null default '[]'::jsonb constraint vendor_payouts_orders_array_check check (jsonb_typeof(order_numbers) = 'array'),
  initiated_at timestamptz not null default now()
);
create index if not exists idx_vendor_payouts_vendor_recent
  on public.vendor_payouts (vendor_id, initiated_at desc, id desc);

-- Extend public.orders with optional vendor fulfillment metadata and payout linkage
alter table public.orders
  add column if not exists payout_id uuid references public.vendor_payouts(id) on delete set null,
  add column if not exists shipping_carrier text,
  add column if not exists tracking_number text,
  add column if not exists pickup_cubby text,
  add column if not exists merchant_notes jsonb not null default '[]'::jsonb;

create index if not exists idx_orders_vendor_payout
  on public.orders (vendor_id, status, payout_id);

-- Order notifications for both Customers and Vendors
create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.users(id) on delete cascade,
  recipient_role text not null
    constraint order_notifications_role_check check (recipient_role in ('CUSTOMER', 'VENDOR')),
  event_type text not null
    constraint order_notifications_event_check check (event_type in (
      'order_placed',
      'order_packed',
      'order_ready_for_pickup',
      'order_shipped',
      'order_delivered',
      'order_cancelled'
    )),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  order_status text not null,
  actor_name text not null,
  title text not null,
  preview text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_order_notifications_recipient_recent
  on public.order_notifications (recipient_id, created_at desc, id desc);
create index if not exists idx_order_notifications_recipient_unread
  on public.order_notifications (recipient_id, read_at) where read_at is null;

alter table public.vendor_payout_accounts enable row level security;
alter table public.vendor_payouts enable row level security;
alter table public.order_notifications enable row level security;

revoke all on
  public.vendor_payout_accounts,
  public.vendor_payouts,
  public.order_notifications
from anon, authenticated;

commit;
