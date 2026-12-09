-- Cash on delivery: a new payment state, in its own migration (a new enum value can't be used in
-- the same transaction that adds it). 'cod' = confirmed, the customer pays the courier on delivery;
-- it becomes 'paid' when the parcel is delivered (20261209000003_cod.sql).
alter type payment_status add value if not exists 'cod' after 'paid';
