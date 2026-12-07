-- Free-text payment instructions (bank details, M-Pesa paybill, ...) printed on
-- every invoice above the notes. Empty by default, so existing invoices render
-- exactly as before until the desk fills it in under Settings.
ALTER TABLE desk_profile ADD COLUMN payment_details TEXT NOT NULL DEFAULT '';
