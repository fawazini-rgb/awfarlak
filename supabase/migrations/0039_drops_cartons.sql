-- 0039: Drops cartons were stored as one piece of the single item (a carton of 24 ice lollies at 2.750 next to
-- one lolly at 0.055). They are removed here and read again as their own items (ld.ts: own id, count, no barcode join).
delete from listings where store_id = 'drops' and url like '%\_Carton' escape '\';
