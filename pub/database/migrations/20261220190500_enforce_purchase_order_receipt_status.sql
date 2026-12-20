-- Keep purchase-order lifecycle states aligned with actual receipt records.
create or replace function public.enforce_purchase_order_receipt_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ordered numeric := 0;
  v_line_received numeric := 0;
  v_receipt_total numeric := 0;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if not (
    (old.status = 'draft' and new.status in ('submitted', 'cancelled'))
    or (old.status = 'submitted' and new.status in ('cancelled', 'part_received', 'received'))
    or (old.status = 'part_received' and new.status = 'received')
  ) then
    raise exception 'This purchase-order status transition is not allowed.';
  end if;

  select
    coalesce(sum(pol.quantity), 0),
    coalesce(sum(pol.received_quantity), 0)
  into v_ordered, v_line_received
  from public.purchase_order_lines pol
  where pol.purchase_order_id = new.id;

  select coalesce(sum(por.quantity), 0)
  into v_receipt_total
  from public.purchase_order_receipts por
  where por.purchase_order_id = new.id;

  if v_line_received <> v_receipt_total then
    raise exception 'Purchase-order receipt totals do not match the line quantities.';
  end if;

  if new.status in ('draft', 'submitted', 'cancelled') and v_receipt_total <> 0 then
    raise exception 'A purchase order with recorded deliveries cannot return to this status.';
  end if;

  if new.status = 'part_received'
     and not (v_receipt_total > 0 and v_receipt_total < v_ordered) then
    raise exception 'A part-received order must have both received and outstanding quantities.';
  end if;

  if new.status = 'received'
     and not (v_ordered > 0 and v_receipt_total = v_ordered) then
    raise exception 'A purchase order can only be marked received when every ordered unit has been recorded.';
  end if;

  return new;
end;
$$;

drop trigger if exists purchase_order_receipt_status_guard on public.purchase_orders;
create trigger purchase_order_receipt_status_guard
before update of status on public.purchase_orders
for each row
execute function public.enforce_purchase_order_receipt_status();
