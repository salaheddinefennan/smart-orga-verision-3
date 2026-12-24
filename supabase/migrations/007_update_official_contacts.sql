-- Update official Smart Orga contact details in site_settings (row id = 1)
-- whatsapp: Primary WhatsApp (floating button & general inquiries) -> +212 690 060 366
-- phone:    Second official line (trip bookings & travel inquiries) -> +212 663 400 968
-- email:    Official email -> smartorga.travel@gmail.com

UPDATE public.site_settings
SET
  whatsapp = '+212 690 060 366',
  phone = '+212 663 400 968',
  email = 'smartorga.travel@gmail.com'
WHERE id = 1;
