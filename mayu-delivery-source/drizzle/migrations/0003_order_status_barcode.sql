ALTER TABLE public.orders ADD COLUMN status text NOT NULL DEFAULT 'enviado';
ALTER TABLE public.orders ADD COLUMN received_at timestamptz;
ALTER TABLE public.products ADD COLUMN barcode text;