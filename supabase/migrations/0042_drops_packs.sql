-- 0042: Drops multi-packs (".../KW004661_Pack") were stored as one piece of the single item: a 6-pack of Al Safi
-- ayran at 0.900 next to one bottle at 0.150 elsewhere. They are removed here and read again as their own items
-- (ld.ts: own id ":pack", count from the picture name, no barcode join). Packs already counted (6 × 250 مل) stay.
delete from listings where store_id = 'drops' and url like '%\_Pack' escape '\' and pack_count = 1;
