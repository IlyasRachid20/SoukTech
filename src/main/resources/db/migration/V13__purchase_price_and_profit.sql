-- What the shop paid for a product, to know its profit. Optional: unknown for existing products.
alter table products add column purchase_price numeric(10,2);
-- The purchase price at the time of the sale, copied onto each sold line so that changing a
-- product's purchase price later never rewrites the profit of past sales. Null when it wasn't known.
alter table sale_items add column unit_cost numeric(10,2);
