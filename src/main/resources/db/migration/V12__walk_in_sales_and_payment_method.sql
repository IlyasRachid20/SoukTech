-- A counter sale no longer needs a registered customer (a walk-in), and records how it was paid.
alter table sales alter column customer_id drop not null;
-- CASH, CARD or TRANSFER. Existing sales (counter sales and cash-on-delivery orders) were paid in cash.
alter table sales add column payment_method varchar(10) default 'CASH' not null;
