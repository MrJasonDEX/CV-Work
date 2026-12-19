-- Ensure operational import RPCs run with caller privileges and retain table RLS.
alter function public.import_stock_delivery(uuid,jsonb) security invoker;
alter function public.import_rota_shifts(uuid,jsonb) security invoker;
alter function public.import_stock_catalogue(uuid,jsonb) security invoker;
alter function public.create_purchase_order(uuid,text,text,text,jsonb) security invoker;
