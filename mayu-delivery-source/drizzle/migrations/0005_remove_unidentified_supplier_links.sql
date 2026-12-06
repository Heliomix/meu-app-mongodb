WITH placeholder_suppliers AS (
  SELECT id FROM public.suppliers
  WHERE lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) IN ('não identificado', 'nao identificado', 'não informado', 'nao informado', 'desconhecido', 'n/a')
)
UPDATE public.products p
SET supplier_id = NULL
FROM placeholder_suppliers s
WHERE p.supplier_id = s.id;

WITH placeholder_suppliers AS (
  SELECT id FROM public.suppliers
  WHERE lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) IN ('não identificado', 'nao identificado', 'não informado', 'nao informado', 'desconhecido', 'n/a')
)
UPDATE public.orders o
SET supplier_id = NULL
FROM placeholder_suppliers s
WHERE o.supplier_id = s.id;

DELETE FROM public.suppliers
WHERE lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) IN ('não identificado', 'nao identificado', 'não informado', 'nao informado', 'desconhecido', 'n/a');