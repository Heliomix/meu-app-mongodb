WITH first_identified_purchase AS (
  SELECT DISTINCT ON (product_id)
    product_id,
    regexp_replace(btrim(supplier_name), '\s+', ' ', 'g') AS supplier_name
  FROM public.price_history
  WHERE btrim(supplier_name) <> ''
    AND lower(regexp_replace(btrim(supplier_name), '\s+', ' ', 'g')) NOT IN ('não identificado', 'nao identificado', 'não informado', 'nao informado', 'desconhecido', 'n/a')
  ORDER BY product_id, invoice_date, created_at, id
), missing_suppliers AS (
  SELECT DISTINCT fp.supplier_name
  FROM first_identified_purchase fp
  WHERE NOT EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE lower(regexp_replace(btrim(s.name), '\s+', ' ', 'g')) = lower(fp.supplier_name)
  )
)
INSERT INTO public.suppliers (user_id, name)
SELECT
  (SELECT user_id FROM public.products ORDER BY created_at, id LIMIT 1),
  supplier_name
FROM missing_suppliers;

WITH first_identified_purchase AS (
  SELECT DISTINCT ON (product_id)
    product_id,
    regexp_replace(btrim(supplier_name), '\s+', ' ', 'g') AS supplier_name
  FROM public.price_history
  WHERE btrim(supplier_name) <> ''
    AND lower(regexp_replace(btrim(supplier_name), '\s+', ' ', 'g')) NOT IN ('não identificado', 'nao identificado', 'não informado', 'nao informado', 'desconhecido', 'n/a')
  ORDER BY product_id, invoice_date, created_at, id
), first_supplier AS (
  SELECT DISTINCT ON (fp.product_id) fp.product_id, s.id AS supplier_id
  FROM first_identified_purchase fp
  JOIN public.suppliers s
    ON lower(regexp_replace(btrim(s.name), '\s+', ' ', 'g')) = lower(fp.supplier_name)
  ORDER BY fp.product_id, s.created_at, s.id
)
UPDATE public.products p
SET supplier_id = fs.supplier_id
FROM first_supplier fs
WHERE p.id = fs.product_id
  AND p.supplier_id IS NULL;