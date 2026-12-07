-- The courier's tracking page for a shipped order (optional; pasted by the admin when marking it shipped).
-- Shown to the customer on their order page and in the "shipped" email. https only.
alter table orders
  add column tracking_url text check (tracking_url is null or (tracking_url ~ '^https://' and length(tracking_url) <= 500));
