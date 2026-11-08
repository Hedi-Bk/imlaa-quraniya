update public.q_institutions
set phone = '28614006'
where phone is null or btrim(phone) = '';
