-- Sample data so the dashboard has something to show. Run after schema.sql.

insert into customers (id, name, address, phone) values
  ('C001', 'Maple Street Apartments', '12 Maple St', '555-0142'),
  ('C002', 'Riverside Café',          '88 River Rd', '555-0177'),
  ('C003', 'Northgate Clinic',        '4 Northgate Ave', '555-0119');

insert into bins (id, customer_id, waste_type, capacity_kg, current_kg) values
  ('B001', 'C001', 'general',    240, 96),
  ('B002', 'C001', 'recyclable', 240, 210),
  ('B003', 'C002', 'organic',    120, 105),
  ('B004', 'C002', 'general',    120, 34),
  ('B005', 'C003', 'hazardous',   60, 18);

insert into deposits (id, bin_id, waste_type, weight_kg, recorded_at) values
  ('D001', 'B001', 'general',     60, now() - interval '52 hours'),
  ('D002', 'B002', 'recyclable', 120, now() - interval '44 hours'),
  ('D003', 'B003', 'organic',     55, now() - interval '30 hours'),
  ('D004', 'B001', 'general',     36, now() - interval '21 hours'),
  ('D005', 'B002', 'recyclable',  90, now() - interval '12 hours'),
  ('D006', 'B004', 'general',     34, now() - interval '8 hours'),
  ('D007', 'B003', 'organic',     50, now() - interval '5 hours'),
  ('D008', 'B005', 'hazardous',   18, now() - interval '2 hours');

insert into pickups (id, bin_id, status, requested_at) values
  ('P001', 'B003', 'requested', now() - interval '4 hours');

-- Keep the id sequences ahead of the rows inserted above.
select setval('customer_seq', 3);
select setval('bin_seq', 5);
select setval('deposit_seq', 8);
select setval('pickup_seq', 1);
