-- ============================================================================
-- DineFlow QR Restaurant Management SaaS - Seed Data
-- Default password for all seeded demo accounts: Password@123
-- ============================================================================

USE `dineflow_saas`;

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE `audit_logs`;
TRUNCATE TABLE `subscriptions`;
TRUNCATE TABLE `subscription_plans`;
TRUNCATE TABLE `restaurant_settings`;
TRUNCATE TABLE `staff_assignments`;
TRUNCATE TABLE `service_requests`;
TRUNCATE TABLE `order_status_history`;
TRUNCATE TABLE `order_items`;
TRUNCATE TABLE `orders`;
TRUNCATE TABLE `customers`;
TRUNCATE TABLE `food_images`;
TRUNCATE TABLE `food_items`;
TRUNCATE TABLE `categories`;
TRUNCATE TABLE `table_qr_tokens`;
TRUNCATE TABLE `restaurant_tables`;
TRUNCATE TABLE `role_permissions`;
TRUNCATE TABLE `permissions`;
TRUNCATE TABLE `users`;
TRUNCATE TABLE `roles`;
TRUNCATE TABLE `restaurants`;

SET FOREIGN_KEY_CHECKS = 1;

-- Roles
INSERT INTO `roles` (`id`, `name`, `display_name`, `description`, `is_system_role`) VALUES
(1, 'super_admin', 'Super Admin', 'Platform-wide SaaS administrator', 1),
(2, 'restaurant_owner', 'Restaurant Owner', 'Full owner access within assigned restaurant', 1),
(3, 'restaurant_manager', 'Restaurant Manager', 'Operational management excluding billing/owner overrides', 1),
(4, 'waiter', 'Waiter', 'Front-of-house service requests, table & order serving', 1),
(5, 'kitchen_staff', 'Kitchen Staff', 'Kitchen Display System access and order prep updates', 1);

-- Permissions
INSERT INTO `permissions` (`id`, `code`, `module`, `description`) VALUES
(1, 'saas:manage', 'saas', 'Manage restaurants, plans, and subscriptions'),
(2, 'dashboard:view', 'dashboard', 'View restaurant analytics dashboard'),
(3, 'orders:read', 'orders', 'View live orders and order history'),
(4, 'orders:manage', 'orders', 'Accept, reject, serve, and complete orders'),
(5, 'kds:view', 'kds', 'Access Kitchen Display System'),
(6, 'kds:update', 'kds', 'Update order prep statuses in KDS'),
(7, 'menu:manage', 'menu', 'Manage categories and food items'),
(8, 'tables:manage', 'tables', 'Manage tables and QR tokens'),
(9, 'service_requests:view', 'service_requests', 'View customer table service requests'),
(10, 'service_requests:manage', 'service_requests', 'Acknowledge, assign, and complete service requests'),
(11, 'customers:view', 'customers', 'View restaurant customer records'),
(12, 'staff:manage', 'staff', 'Create and manage restaurant staff'),
(13, 'reports:view', 'reports', 'View and export financial & operational reports'),
(14, 'settings:manage', 'settings', 'Modify restaurant settings and languages');

-- Role Permissions
-- super_admin
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(1, 1);

-- restaurant_owner (all restaurant permissions)
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(2, 2),(2, 3),(2, 4),(2, 5),(2, 6),(2, 7),(2, 8),(2, 9),(2, 10),(2, 11),(2, 12),(2, 13),(2, 14);

-- restaurant_manager (all except staff/settings restricted? Manager can manage operations & reports)
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(3, 2),(3, 3),(3, 4),(3, 5),(3, 6),(3, 7),(3, 8),(3, 9),(3, 10),(3, 11),(3, 13);

-- waiter
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(4, 2),(4, 3),(4, 4),(4, 9),(4, 10);

-- kitchen_staff (strictly KDS & active order prep, no financial reports or settings)
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(5, 5),(5, 6);

-- Subscription Plans
INSERT INTO `subscription_plans` (`id`, `name`, `slug`, `description`, `monthly_price`, `yearly_price`, `max_tables`, `max_menu_items`, `max_staff`, `features`, `trial_days`, `is_active`) VALUES
(1, 'Starter', 'starter', 'Essential QR ordering for cozy cafes and bistros', 999.00, 9990.00, 12, 60, 6, '["QR Table Ordering","Live Order Tracking","Service Requests","Multilingual Menu"]', 14, 1),
(2, 'Growth', 'growth', 'Complete dining room, KDS, and analytics suite', 2499.00, 24990.00, 40, 250, 25, '["Everything in Starter","Kitchen Display System","Waiter Assignment","CSV & Print Reports","Custom Tax Rules"]', 14, 1),
(3, 'Enterprise', 'enterprise', 'Multi-floor dining operations with priority SLA', 4999.00, 49990.00, 200, 1000, 100, '["Everything in Growth","Unlimited Floors","Dedicated Account Support","Audit Logs & Custom Branding"]', 30, 1);

-- Restaurants
INSERT INTO `restaurants` (`id`, `name`, `slug`, `logo_url`, `description`, `address`, `city`, `state`, `country`, `phone`, `email`, `website`, `currency`, `timezone`, `is_active`) VALUES
(1, 'Saffron & Sage Kitchen', 'saffron-sage', '/assets/images/restaurants/saffron-logo.png', 'Contemporary Indian & Pan-Asian dining crafted with heirloom spices and seasonal produce.', '42 Linking Road, Bandra West', 'Mumbai', 'Maharashtra', 'India', '+91 22 4012 8890', 'hello@saffronsage.in', 'https://saffronsage.in', 'INR', 'Asia/Kolkata', 1),
(2, 'The Velvet Olive Bistro', 'velvet-olive', '/assets/images/restaurants/velvet-logo.png', 'Artisanal wood-fired pizzas, handcrafted gourmet burgers, and botanical coolers.', '18 Koregaon Park Lane 7', 'Pune', 'Maharashtra', 'India', '+91 20 6712 3340', 'care@velvetolive.in', 'https://velvetolive.in', 'INR', 'Asia/Kolkata', 1);

-- Restaurant Settings
INSERT INTO `restaurant_settings` (`restaurant_id`, `welcome_message`, `welcome_message_hi`, `welcome_message_mr`, `cover_image_url`, `tax_name`, `tax_rate`, `service_charge_rate`, `currency_code`, `currency_symbol`, `default_language`, `enabled_languages`, `estimated_prep_minutes`, `service_request_cooldown_seconds`, `opening_hours`, `auto_accept_orders`) VALUES
(1, 'Welcome to Saffron & Sage Kitchen. Browse our freshly prepared menu and order right from your table.', 'सैफ्रॉन एंड सेज किचन में आपका स्वागत है। हमारे ताज़ा व्यंजन देखें और अपनी टेबल से ऑर्डर करें।', 'सॅफ्रॉन अँड सेज किचनमध्ये आपले स्वागत आहे. आमचा ताजा मेनू पहा आणि तुमच्या टेबलवरून ऑर्डर करा.', '/assets/images/restaurants/saffron-cover.png', 'GST', 5.00, 0.00, 'INR', '₹', 'en', '["en","mr","hi"]', 18, 120, '{"mon_fri":"11:30 AM - 11:30 PM","sat_sun":"11:00 AM - 12:00 AM"}', 0),
(2, 'Welcome to The Velvet Olive Bistro. Wood-fired pizzas, smash burgers, and cold-pressed coolers at your fingertips.', 'द वेल्वेट ऑलिव्ह बिस्ट्रो में आपका स्वागत है। वुड-फायर्ड पिज़्ज़ा और ताज़ा बर्गर ऑर्डर करें।', 'द वेल्वेट ऑलिव्ह बिस्ट्रोमध्ये आपले स्वागत आहे. वुड-फायर्ड पिझ्झा आणि बर्गर ऑर्डर करा.', '/assets/images/restaurants/velvet-cover.png', 'GST', 5.00, 2.50, 'INR', '₹', 'en', '["en","mr","hi"]', 20, 90, '{"mon_sun":"12:00 PM - 11:30 PM"}', 0);

-- Subscriptions
INSERT INTO `subscriptions` (`restaurant_id`, `plan_id`, `status`, `billing_cycle`, `trial_starts_at`, `trial_ends_at`, `current_period_start`, `current_period_end`, `notes`) VALUES
(1, 2, 'active', 'yearly', DATE_SUB(NOW(), INTERVAL 45 DAY), DATE_SUB(NOW(), INTERVAL 31 DAY), DATE_SUB(NOW(), INTERVAL 30 DAY), DATE_ADD(NOW(), INTERVAL 335 DAY), 'Annual Growth subscription active'),
(2, 1, 'trial', 'monthly', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_ADD(NOW(), INTERVAL 11 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_ADD(NOW(), INTERVAL 11 DAY), '14-day onboarding trial');

-- Users (Password@123)
INSERT INTO `users` (`id`, `restaurant_id`, `role_id`, `full_name`, `email`, `phone`, `password_hash`, `is_active`) VALUES
(1, NULL, 1, 'Aarav Deshmukh (Super Admin)', 'superadmin@dineflow.saas', '+91 98200 10001', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(2, 1, 2, 'Rohan Kulkarni', 'owner@saffronsage.in', '+91 98200 20001', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(3, 1, 3, 'Meera Joshi', 'manager@saffronsage.in', '+91 98200 20002', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(4, 1, 4, 'Kabir Naik', 'waiter@saffronsage.in', '+91 98200 20003', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(5, 1, 5, 'Chef Vikram Rao', 'kitchen@saffronsage.in', '+91 98200 20004', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(6, 2, 2, 'Neha Kapoor', 'owner@velvetolive.in', '+91 98200 30001', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1),
(7, 2, 5, 'Chef Aditya Verma', 'kitchen@velvetolive.in', '+91 98200 30002', '$2a$10$x0R.paOK7/aVN3uWpbtnSuuff5L9L.g9wSR7byrUmT2O5klkBbfBG', 1);

-- Restaurant Tables
INSERT INTO `restaurant_tables` (`id`, `restaurant_id`, `table_number`, `table_name`, `seating_capacity`, `floor_section`, `status`, `is_active`) VALUES
(1, 1, 'T-01', 'Window Alcove 1', 2, 'Main Dining', 'occupied', 1),
(2, 1, 'T-02', 'Garden View 2', 4, 'Main Dining', 'order_pending', 1),
(3, 1, 'T-03', 'Courtyard 3', 4, 'Courtyard', 'available', 1),
(4, 1, 'T-04', 'Family Booth 4', 6, 'Main Dining', 'available', 1),
(5, 1, 'T-05', 'Chef Counter 5', 2, 'Lounge', 'service_required', 1),
(6, 1, 'T-06', 'Private Corner 6', 8, 'VIP Mezzanine', 'available', 1),
(7, 2, 'T-01', 'Patio Table 1', 4, 'Outdoor Patio', 'occupied', 1),
(8, 2, 'T-02', 'Brick Arch 2', 2, 'Indoor Bistro', 'available', 1),
(9, 2, 'T-03', 'Olive Booth 3', 6, 'Indoor Bistro', 'available', 1),
(10, 2, 'T-04', 'Bar High-Top 4', 4, 'Bar Deck', 'available', 1);

-- Table QR Tokens
INSERT INTO `table_qr_tokens` (`id`, `restaurant_id`, `table_id`, `token`, `qr_url`, `is_active`, `created_by`) VALUES
(1, 1, 1, 'saffron-t01-token', 'http://localhost:4200/menu/saffron-sage/saffron-t01-token', 1, 2),
(2, 1, 2, 'saffron-t02-token', 'http://localhost:4200/menu/saffron-sage/saffron-t02-token', 1, 2),
(3, 1, 3, 'saffron-t03-token', 'http://localhost:4200/menu/saffron-sage/saffron-t03-token', 1, 2),
(4, 1, 4, 'saffron-t04-token', 'http://localhost:4200/menu/saffron-sage/saffron-t04-token', 1, 2),
(5, 1, 5, 'saffron-t05-token', 'http://localhost:4200/menu/saffron-sage/saffron-t05-token', 1, 2),
(6, 1, 6, 'saffron-t06-token', 'http://localhost:4200/menu/saffron-sage/saffron-t06-token', 1, 2),
(7, 2, 7, 'velvet-t01-token', 'http://localhost:4200/menu/velvet-olive/velvet-t01-token', 1, 6),
(8, 2, 8, 'velvet-t02-token', 'http://localhost:4200/menu/velvet-olive/velvet-t02-token', 1, 6),
(9, 2, 9, 'velvet-t03-token', 'http://localhost:4200/menu/velvet-olive/velvet-t03-token', 1, 6),
(10, 2, 10, 'velvet-t04-token', 'http://localhost:4200/menu/velvet-olive/velvet-t04-token', 1, 6);

-- Categories (Restaurant 1 covers all 9 requested categories + Restaurant 2 categories)
INSERT INTO `categories` (`id`, `restaurant_id`, `name`, `name_hi`, `name_mr`, `description`, `image_url`, `display_order`, `is_active`) VALUES
(1, 1, 'Starters', 'स्टार्टर्स', 'स्टार्टर्स', 'Crisp appetizers and tandoor small plates', '/assets/images/food/paneer-tikka.png', 1, 1),
(2, 1, 'Main Course', 'मेन कोर्स', 'मुख्य जेवण', 'Signature curries, biryanis and artisan breads', '/assets/images/food/butter-chicken.png', 2, 1),
(3, 1, 'Indian', 'भारतीय व्यंजन', 'भारतीय पदार्थ', 'Regional Indian classics slow-cooked in copper pots', '/assets/images/food/dal-makhani.png', 3, 1),
(4, 1, 'Chinese', 'चाइनीज़', 'चायनीज', 'Wok-tossed Indo-Chinese favorites', '/assets/images/food/hakka-noodles.png', 4, 1),
(5, 1, 'South Indian', 'दक्षिण भारतीय', 'दक्षिण भारतीय', 'Crisp dosas, filter coffee and coastal specialties', '/assets/images/food/masala-dosa.png', 5, 1),
(6, 1, 'Pizza', 'पिज़्ज़ा', 'पिझ्झा', 'Hand-stretched stone-baked flatbreads', '/assets/images/food/margherita-pizza.png', 6, 1),
(7, 1, 'Burger', 'बर्गर', 'बर्गर', 'Brioche smash burgers with house sauces', '/assets/images/food/gourmet-burger.png', 7, 1),
(8, 1, 'Beverages', 'पेय पदार्थ', 'पेये', 'Crafted mocktails, lassi and cold brews', '/assets/images/food/mango-lassi.png', 8, 1),
(9, 1, 'Desserts', 'मिठाइयाँ', 'गोड पदार्थ', 'Warm Indian mithai and artisanal sweets', '/assets/images/food/gulab-jamun.png', 9, 1),
(10, 2, 'Pizza', 'पिज़्ज़ा', 'पिझ्झा', 'Wood-fired Neapolitan sourdough pizzas', '/assets/images/food/margherita-pizza.png', 1, 1),
(11, 2, 'Burger', 'बर्गर', 'बर्गर', 'Double-seared gourmet burgers', '/assets/images/food/gourmet-burger.png', 2, 1),
(12, 2, 'Beverages', 'पेय पदार्थ', 'पेये', 'Botanical sodas and specialty espresso', '/assets/images/food/mango-lassi.png', 3, 1);

-- Food Items
INSERT INTO `food_items` (`id`, `restaurant_id`, `category_id`, `name`, `name_hi`, `name_mr`, `description`, `description_hi`, `description_mr`, `price`, `is_veg`, `is_available`, `is_featured`, `is_popular`, `prep_time_minutes`, `stock_quantity`, `image_url`, `display_order`) VALUES
(1, 1, 1, 'Smoked Paneer Tikka', 'स्मोक्ड पनीर टिक्का', 'स्मोक्ड पनीर टिक्का', 'Charcoal-grilled cottage cheese marinated in Kashmiri chili, hung curd, and charred bell peppers.', 'कश्मीरी मिर्च और दही में मैरिनेटेड चारकोल-ग्रिल्ड पनीर।', 'काश्मिरी मिरची आणि दह्यात मॅरीनेट केलेले चारकोल-ग्रिल्ड पनीर.', 340.00, 1, 1, 1, 1, 16, 40, '/assets/images/food/paneer-tikka.png', 1),
(2, 1, 1, 'Crispy Lotus Stem', 'क्रिस्पी लोटस स्टेम', 'कुरकुरीत कमळ काकडी', 'Honey-chili glazed lotus stem tossed with toasted sesame and scallions.', 'शहद-मिर्च ग्लेज़्ड कमल ककड़ी और तिल।', 'मध-मिरची ग्लेझ्ड कमळ काकडी आणि तीळ.', 310.00, 1, 1, 0, 1, 12, 30, '/assets/images/food/crispy-corn.png', 2),
(3, 1, 2, 'Old Delhi Butter Chicken', 'ओल्ड दिल्ली बटर चिकन', 'ओल्ड दिल्ली बटर चिकन', 'Tandoor-roasted chicken simmered in velvety tomato-fenugreek makhani gravy.', 'मखनी टमाटर ग्रेवी में पका तंदूरी चिकन।', 'मखनी टोमॅटो ग्रेव्हीमध्ये शिजवलेले तंदूरी चिकन.', 460.00, 0, 1, 1, 1, 20, 35, '/assets/images/food/butter-chicken.png', 1),
(4, 1, 2, 'Royal Hyderabadi Biryani', 'रॉयल हैदराबादी बिरयानी', 'रॉयल हैदराबादी बिर्याणी', 'Saffron-kissed aged basmati layered with caramelized onions and mint raita.', 'केसर बासमती चावल और रायता के साथ दम बिरयानी।', 'केशर बासमती तांदूळ आणि रायत्यासोबत दम बिर्याणी.', 420.00, 0, 1, 1, 1, 24, 25, '/assets/images/food/hyderabadi-biryani.png', 2),
(5, 1, 3, '24-Hour Dal Makhani', '24-घंटे दाल मखनी', '२४-तास दाल मखनी', 'Slow-simmered black lentils finished with white butter and cream.', 'धीमी आंच पर पकी काली दाल मखनी।', 'मंद आचेवर शिजवलेली काळी डाळ मखनी.', 320.00, 1, 1, 0, 1, 15, NULL, '/assets/images/food/dal-makhani.png', 1),
(6, 1, 4, 'Chili Garlic Hakka Noodles', 'चिली गार्लिक हक्का नूडल्स', 'चिली गार्लिक हक्का नूडल्स', 'High-flame wok noodles with crisp bok choy, shiitake, and burnt garlic.', 'तेज आंच पर भुने हक्का नूडल्स और सब्जियाँ।', 'मोठ्या आचेवर परतलेले हक्का नूडल्स आणि भाज्या.', 290.00, 1, 1, 0, 1, 14, NULL, '/assets/images/food/hakka-noodles.png', 1),
(7, 1, 5, 'Ghee Roast Masala Dosa', 'घी रोस्ट मसाला डोसा', 'तूप रोस्ट मसाला डोसा', 'Golden fermented crepe folded over spiced potato mash with three chutneys.', 'देसी घी में बना कुरकुरा मसाला डोसा और तीन चटनियाँ।', 'गावरान तुपातला कुरकुरीत मसाला डोसा आणि तीन चटण्या.', 240.00, 1, 1, 1, 1, 12, NULL, '/assets/images/food/masala-dosa.png', 1),
(8, 1, 6, 'Truffle Margherita Flatbread', 'ट्रफल मार्गेरिटा पिज़्ज़ा', 'ट्रफल मार्गेरिटा पिझ्झा', 'San Marzano tomato, fresh buffalo mozzarella, basil oil, and aged parmesan.', 'ताज़ा मोज़रेला और तुलसी के साथ मार्गेरिटा पिज़्ज़ा।', 'ताज्या मोझरेला आणि तुळशीसह मार्गेरिटा पिझ्झा.', 410.00, 1, 1, 0, 0, 18, NULL, '/assets/images/food/margherita-pizza.png', 1),
(9, 1, 7, 'Crispy Herb Smash Burger', 'क्रिस्पी हर्ब स्मैश बर्गर', 'क्रिस्पी हर्ब स्मॅश बर्गर', 'Toasted brioche bun, spiced herb patty, aged cheddar, and caramelized onion jam.', 'ब्रियोश बन में चीज़ और हर्ब बर्गर।', 'ब्रियोश बनमध्ये चीज आणि हर्ब बर्गर.', 295.00, 1, 1, 0, 1, 15, NULL, '/assets/images/food/gourmet-burger.png', 1),
(10, 1, 8, 'Alphonso Saffron Lassi', 'अल्फांसो केसर लस्सी', 'हापूस केशर लस्सी', 'Chilled Ratnagiri mango churned with probiotic yogurt and pistachio crumble.', 'रत्नागिरी आम और केसर की ठंडी लस्सी।', 'रत्नागिरी हापूस आंबा आणि केशराची थंड लस्सी.', 180.00, 1, 1, 1, 1, 6, NULL, '/assets/images/food/mango-lassi.png', 1),
(11, 1, 9, 'Warm Pistachio Gulab Jamun', 'गर्म पिस्ता गुलाब जामुन', 'गरम पिस्ता गुलाब जामून', 'Cardamom-scented khoya dumplings poached in saffron rose syrup.', 'केसर गुलाब सिरप में डूबे गर्म गुलाब जामुन।', 'केशर गुलाब पाकात भिजवलेले गरम गुलाब जामून.', 190.00, 1, 1, 0, 1, 8, NULL, '/assets/images/food/gulab-jamun.png', 1),
(12, 1, 1, 'Seasonal Truffle Mushroom Galouti (Sold Out)', 'सीज़नल मशरूम गलौटी', 'सीझनल मशरूम गलौटी', 'Limited harvest wild mushroom patties on mini saffron ulte tawe ka paratha.', 'सीमित उपलब्धता मशरूम गलौटी।', 'मर्यादित उपलब्धता मशरूम गलौटी.', 360.00, 1, 0, 0, 0, 18, 0, '/assets/images/food/paneer-tikka.png', 3),
(13, 2, 10, 'Burrata & Basil Wood-Fired Pizza', 'बुराटा वुड-फायर्ड पिज़्ज़ा', 'बुराटा वुड-फायर्ड पिझ्झा', '48-hour sourdough crust topped with creamy burrata and confit cherry tomatoes.', 'क्रीमी बुराटा और चेरी टमाटर के साथ सोरडो पिज़्ज़ा।', 'क्रीमी बुराटा आणि चेरी टोमॅटोसह सोरडो पिझ्झा.', 520.00, 1, 1, 1, 1, 18, NULL, '/assets/images/food/margherita-pizza.png', 1),
(14, 2, 11, 'Double Brioche Smash Burger', 'डबल ब्रियोश स्मैश बर्गर', 'डबल ब्रियोश स्मॅश बर्गर', 'Juicy seared chicken smash patty, smoky chipotle aioli, and pickled jalapenos.', 'स्मोकी चिपोटल एओली के साथ डबल बर्गर।', 'स्मोकी चिपोटल एओलीसह डबल बर्गर.', 380.00, 0, 1, 1, 1, 16, NULL, '/assets/images/food/gourmet-burger.png', 1),
(15, 2, 12, 'Sparkling Yuzu Mint Cooler', 'स्पार्कलिंग युज़ू मिंट कूलर', 'स्पार्कलिंग युझू मिंट कूलर', 'Cold-pressed citrus refresher with garden mint and tonic fizz.', 'ताज़ा पुदीना और सिट्रस कूलर।', 'ताजा पुदिना आणि लिंबूवर्गीय कूलर.', 210.00, 1, 1, 0, 1, 5, NULL, '/assets/images/food/mango-lassi.png', 1);

-- Food Images
INSERT INTO `food_images` (`restaurant_id`, `food_item_id`, `image_url`, `is_primary`, `sort_order`) VALUES
(1, 1, '/assets/images/food/paneer-tikka.png', 1, 1),
(1, 3, '/assets/images/food/butter-chicken.png', 1, 1),
(1, 4, '/assets/images/food/hyderabadi-biryani.png', 1, 1),
(1, 7, '/assets/images/food/masala-dosa.png', 1, 1),
(1, 10, '/assets/images/food/mango-lassi.png', 1, 1),
(2, 13, '/assets/images/food/margherita-pizza.png', 1, 1);

-- Customers
INSERT INTO `customers` (`id`, `restaurant_id`, `name`, `phone`, `email`, `visit_count`, `total_orders`, `total_spent`, `last_order_at`) VALUES
(1, 1, 'Siddharth Malhotra', '+91 98111 22334', 'siddharth@example.com', 3, 3, 2782.50, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(2, 1, 'Priya Deshpande', '+91 98222 33445', 'priya@example.com', 2, 2, 1596.00, DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
(3, 2, 'Arjun Mehta', '+91 98333 44556', 'arjun@example.com', 1, 1, 945.00, DATE_SUB(NOW(), INTERVAL 1 DAY));

-- Orders (spanning past 7 days + today's active & completed orders)
INSERT INTO `orders` (`id`, `restaurant_id`, `table_id`, `customer_id`, `order_number`, `customer_name`, `customer_phone`, `language`, `status`, `subtotal`, `tax_rate`, `tax_amount`, `service_charge_amount`, `total_amount`, `special_instructions`, `estimated_prep_minutes`, `accepted_at`, `preparing_at`, `ready_at`, `served_at`, `completed_at`, `created_at`) VALUES
(1, 1, 1, 1, 'ORD-20261205-1001', 'Siddharth Malhotra', '+91 98111 22334', 'en', 'completed', 980.00, 5.00, 49.00, 0.00, 1029.00, 'Extra mint chutney please', 20, DATE_SUB(NOW(), INTERVAL 3 HOUR), DATE_SUB(NOW(), INTERVAL 175 MINUTE), DATE_SUB(NOW(), INTERVAL 160 MINUTE), DATE_SUB(NOW(), INTERVAL 155 MINUTE), DATE_SUB(NOW(), INTERVAL 120 MINUTE), DATE_SUB(NOW(), INTERVAL 185 MINUTE)),
(2, 1, 2, 2, 'ORD-20261205-1002', 'Priya Deshpande', '+91 98222 33445', 'mr', 'preparing', 800.00, 5.00, 40.00, 0.00, 840.00, 'Less spicy for Butter Chicken', 20, DATE_SUB(NOW(), INTERVAL 12 MINUTE), DATE_SUB(NOW(), INTERVAL 8 MINUTE), NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
(3, 1, 5, NULL, 'ORD-20261205-1003', 'Table 5 Guest', NULL, 'en', 'pending', 520.00, 5.00, 26.00, 0.00, 546.00, 'Serve lassi with starters', 16, NULL, NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 4 MINUTE)),
(4, 1, 3, 1, 'ORD-20261204-0991', 'Siddharth Malhotra', '+91 98111 22334', 'en', 'completed', 1100.00, 5.00, 55.00, 0.00, 1155.00, NULL, 20, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY)),
(5, 1, 4, NULL, 'ORD-20261203-0982', 'Walk-in Diner', NULL, 'hi', 'completed', 740.00, 5.00, 37.00, 0.00, 777.00, NULL, 18, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY)),
(6, 1, 6, NULL, 'ORD-20261202-0975', 'Corporate Table', NULL, 'en', 'cancelled', 420.00, 5.00, 21.00, 0.00, 441.00, 'Guest had to leave urgently', 20, NULL, NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(7, 2, 7, 3, 'ORD-20261204-2001', 'Arjun Mehta', '+91 98333 44556', 'en', 'completed', 900.00, 5.00, 45.00, 22.50, 967.50, 'Extra chili flakes', 18, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY));

-- Order Items
INSERT INTO `order_items` (`restaurant_id`, `order_id`, `food_item_id`, `item_name_snapshot`, `item_price_snapshot`, `is_veg_snapshot`, `quantity`, `line_total`, `special_note`) VALUES
(1, 1, 1, 'Smoked Paneer Tikka', 340.00, 1, 1, 340.00, NULL),
(1, 1, 5, '24-Hour Dal Makhani', 320.00, 1, 2, 640.00, NULL),
(1, 2, 3, 'Old Delhi Butter Chicken', 460.00, 0, 1, 460.00, 'Mild spice'),
(1, 2, 1, 'Smoked Paneer Tikka', 340.00, 1, 1, 340.00, NULL),
(1, 3, 1, 'Smoked Paneer Tikka', 340.00, 1, 1, 340.00, NULL),
(1, 3, 10, 'Alphonso Saffron Lassi', 180.00, 1, 1, 180.00, NULL),
(1, 4, 4, 'Royal Hyderabadi Biryani', 420.00, 0, 2, 840.00, NULL),
(1, 4, 7, 'Ghee Roast Masala Dosa', 240.00, 1, 1, 240.00, NULL),
(1, 5, 6, 'Chili Garlic Hakka Noodles', 290.00, 1, 2, 580.00, NULL),
(1, 5, 11, 'Warm Pistachio Gulab Jamun', 190.00, 1, 1, 190.00, NULL),
(1, 6, 4, 'Royal Hyderabadi Biryani', 420.00, 0, 1, 420.00, NULL),
(2, 7, 13, 'Burrata & Basil Wood-Fired Pizza', 520.00, 1, 1, 520.00, NULL),
(2, 7, 14, 'Double Brioche Smash Burger', 380.00, 0, 1, 380.00, NULL);

-- Order Status History
INSERT INTO `order_status_history` (`restaurant_id`, `order_id`, `from_status`, `to_status`, `changed_by_user_id`, `note`, `created_at`) VALUES
(1, 1, NULL, 'pending', NULL, 'Order placed via Table T-01 QR', DATE_SUB(NOW(), INTERVAL 185 MINUTE)),
(1, 1, 'pending', 'accepted', 3, 'Accepted by floor manager', DATE_SUB(NOW(), INTERVAL 180 MINUTE)),
(1, 1, 'accepted', 'preparing', 5, 'Started in tandoor', DATE_SUB(NOW(), INTERVAL 175 MINUTE)),
(1, 1, 'preparing', 'ready', 5, 'Ready at pass', DATE_SUB(NOW(), INTERVAL 160 MINUTE)),
(1, 1, 'ready', 'served', 4, 'Served to table', DATE_SUB(NOW(), INTERVAL 155 MINUTE)),
(1, 1, 'served', 'completed', 3, 'Order settled and closed', DATE_SUB(NOW(), INTERVAL 120 MINUTE)),
(1, 2, NULL, 'pending', NULL, 'Order placed via Table T-02 QR', DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
(1, 2, 'pending', 'accepted', 3, 'Accepted', DATE_SUB(NOW(), INTERVAL 12 MINUTE)),
(1, 2, 'accepted', 'preparing', 5, 'Cooking in progress', DATE_SUB(NOW(), INTERVAL 8 MINUTE)),
(1, 3, NULL, 'pending', NULL, 'Order placed via Table T-05 QR', DATE_SUB(NOW(), INTERVAL 4 MINUTE));

-- Service Requests
INSERT INTO `service_requests` (`id`, `restaurant_id`, `table_id`, `request_type`, `status`, `customer_note`, `assigned_staff_id`, `cooldown_until`, `acknowledged_at`, `created_at`) VALUES
(1, 1, 5, 'water_bottle', 'new', 'Two chilled mineral water bottles please', NULL, DATE_ADD(NOW(), INTERVAL 90 SECOND), NULL, DATE_SUB(NOW(), INTERVAL 2 MINUTE)),
(2, 1, 1, 'request_bill', 'acknowledged', 'Ready for final table check', 4, DATE_SUB(NOW(), INTERVAL 1 MINUTE), NOW(), DATE_SUB(NOW(), INTERVAL 6 MINUTE)),
(3, 2, 7, 'call_waiter', 'completed', 'Need high chair', NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 3 HOUR));

-- Staff Assignments
INSERT INTO `staff_assignments` (`restaurant_id`, `user_id`, `assignment_type`, `table_id`, `service_request_id`, `notes`, `is_active`, `assigned_by`) VALUES
(1, 4, 'table', 1, 2, 'Assigned to handle bill request at T-01', 1, 3),
(1, 4, 'section', NULL, NULL, 'Main Dining Floor', 1, 2);

-- Audit Logs
INSERT INTO `audit_logs` (`restaurant_id`, `user_id`, `action`, `entity_type`, `entity_id`, `details`, `ip_address`) VALUES
(NULL, 1, 'SUBSCRIPTION_PROVISIONED', 'restaurant', '1', '{"plan":"growth","status":"active"}', '127.0.0.1'),
(1, 2, 'RESTAURANT_SETTINGS_UPDATED', 'restaurant_settings', '1', '{"enabled_languages":["en","mr","hi"]}', '127.0.0.1');
