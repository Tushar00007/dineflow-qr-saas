const Joi = require('joi');

const loginSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).max(180).required(),
  password: Joi.string().min(6).max(128).required()
});

const updateProfileSchema = Joi.object({
  fullName: Joi.string().min(2).max(150).required(),
  phone: Joi.string().allow('', null).max(30)
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().min(6).max(128).required(),
  newPassword: Joi.string().min(8).max(128).required()
});

// Super Admin schemas
const createRestaurantSchema = Joi.object({
  name: Joi.string().min(2).max(150).required(),
  slug: Joi.string().pattern(/^[a-z0-9-]+$/).min(2).max(150).required(),
  description: Joi.string().allow('', null).max(2000),
  address: Joi.string().allow('', null).max(300),
  city: Joi.string().allow('', null).max(100),
  state: Joi.string().allow('', null).max(100),
  country: Joi.string().max(100).default('India'),
  phone: Joi.string().allow('', null).max(30),
  email: Joi.string().email({ tlds: { allow: false } }).allow('', null).max(150),
  currency: Joi.string().max(10).default('INR'),
  timezone: Joi.string().max(64).default('Asia/Kolkata'),
  planId: Joi.number().integer().positive().required(),
  billingCycle: Joi.string().valid('monthly', 'yearly').default('monthly'),
  subscriptionStatus: Joi.string().valid('trial', 'active').default('trial'),
  trialDays: Joi.number().integer().min(0).max(90).default(14),
  ownerName: Joi.string().min(2).max(150).required(),
  ownerEmail: Joi.string().email({ tlds: { allow: false } }).max(180).required(),
  ownerPhone: Joi.string().allow('', null).max(30),
  ownerPassword: Joi.string().min(8).max(128).required()
});

const updateRestaurantStatusSchema = Joi.object({
  isActive: Joi.boolean().required()
});

const updateSubscriptionSchema = Joi.object({
  planId: Joi.number().integer().positive().required(),
  status: Joi.string().valid('trial', 'active', 'past_due', 'suspended', 'cancelled', 'expired').required(),
  billingCycle: Joi.string().valid('monthly', 'yearly').default('monthly'),
  trialDays: Joi.number().integer().min(0).max(180).optional(),
  notes: Joi.string().allow('', null).max(500)
});

const createPlanSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  slug: Joi.string().pattern(/^[a-z0-9-]+$/).min(2).max(100).required(),
  description: Joi.string().allow('', null).max(500),
  monthlyPrice: Joi.number().min(0).required(),
  yearlyPrice: Joi.number().min(0).required(),
  maxTables: Joi.number().integer().min(1).required(),
  maxMenuItems: Joi.number().integer().min(1).required(),
  maxStaff: Joi.number().integer().min(1).required(),
  trialDays: Joi.number().integer().min(0).max(90).default(14),
  features: Joi.array().items(Joi.string().max(120)).default([]),
  isActive: Joi.boolean().default(true)
});

// Category & Food schemas
const categorySchema = Joi.object({
  name: Joi.string().min(2).max(120).required(),
  nameHi: Joi.string().allow('', null).max(150),
  nameMr: Joi.string().allow('', null).max(150),
  description: Joi.string().allow('', null).max(500),
  imageUrl: Joi.string().allow('', null).max(500),
  displayOrder: Joi.number().integer().min(0).default(0),
  isActive: Joi.boolean().default(true)
});

const foodItemSchema = Joi.object({
  categoryId: Joi.number().integer().positive().required(),
  name: Joi.string().min(2).max(160).required(),
  nameHi: Joi.string().allow('', null).max(200),
  nameMr: Joi.string().allow('', null).max(200),
  description: Joi.string().allow('', null).max(2000),
  descriptionHi: Joi.string().allow('', null).max(2000),
  descriptionMr: Joi.string().allow('', null).max(2000),
  price: Joi.number().positive().precision(2).max(999999).required(),
  isVeg: Joi.boolean().default(true),
  isAvailable: Joi.boolean().default(true),
  isFeatured: Joi.boolean().default(false),
  isPopular: Joi.boolean().default(false),
  prepTimeMinutes: Joi.number().integer().min(1).max(240).default(15),
  stockQuantity: Joi.number().integer().min(0).allow(null).default(null),
  imageUrl: Joi.string().allow('', null).max(500),
  displayOrder: Joi.number().integer().min(0).default(0)
});

// Table schemas
const tableSchema = Joi.object({
  tableNumber: Joi.string().min(1).max(30).required(),
  tableName: Joi.string().min(1).max(100).required(),
  seatingCapacity: Joi.number().integer().min(1).max(50).default(4),
  floorSection: Joi.string().min(1).max(80).default('Main Dining'),
  isActive: Joi.boolean().default(true)
});

const tableStatusSchema = Joi.object({
  status: Joi.string().valid('available', 'occupied', 'order_pending', 'service_required').required()
});

// Public Customer Order & Service Request schemas
const placeOrderSchema = Joi.object({
  restaurantSlug: Joi.string().pattern(/^[a-z0-9-]+$/).required(),
  tableToken: Joi.string().min(6).max(128).required(),
  idempotencyKey: Joi.string().min(8).max(100).optional(),
  customerName: Joi.string().allow('', null).max(150),
  customerPhone: Joi.string().allow('', null).max(30),
  language: Joi.string().valid('en', 'mr', 'hi').default('en'),
  specialInstructions: Joi.string().allow('', null).max(1000),
  items: Joi.array()
    .items(
      Joi.object({
        foodItemId: Joi.number().integer().positive().required(),
        quantity: Joi.number().integer().min(1).max(50).required(),
        specialNote: Joi.string().allow('', null).max(300)
      })
    )
    .min(1)
    .max(50)
    .required()
});

const createServiceRequestSchema = Joi.object({
  restaurantSlug: Joi.string().pattern(/^[a-z0-9-]+$/).required(),
  tableToken: Joi.string().min(6).max(128).required(),
  requestType: Joi.string().valid('water_bottle', 'table_cleaning', 'call_waiter', 'request_bill').required(),
  customerNote: Joi.string().allow('', null).max(400)
});

// Admin Order & Service Request status updates
const updateOrderStatusSchema = Joi.object({
  status: Joi.string().valid('pending', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled').required(),
  rejectionReason: Joi.string().allow('', null).max(500),
  note: Joi.string().allow('', null).max(500)
});

const updateServiceRequestStatusSchema = Joi.object({
  status: Joi.string().valid('new', 'acknowledged', 'in_progress', 'completed', 'cancelled').required(),
  assignedStaffId: Joi.number().integer().positive().allow(null).optional(),
  note: Joi.string().allow('', null).max(400)
});

// Staff schemas
const createStaffSchema = Joi.object({
  fullName: Joi.string().min(2).max(150).required(),
  email: Joi.string().email({ tlds: { allow: false } }).max(180).required(),
  phone: Joi.string().allow('', null).max(30),
  roleId: Joi.number().integer().valid(2, 3, 4, 5).required(),
  password: Joi.string().min(8).max(128).required(),
  isActive: Joi.boolean().default(true)
});

const updateStaffSchema = Joi.object({
  fullName: Joi.string().min(2).max(150).required(),
  phone: Joi.string().allow('', null).max(30),
  roleId: Joi.number().integer().valid(2, 3, 4, 5).required(),
  isActive: Joi.boolean().required()
});

const resetStaffPasswordSchema = Joi.object({
  newPassword: Joi.string().min(8).max(128).required()
});

// Restaurant Settings schema
const updateSettingsSchema = Joi.object({
  name: Joi.string().min(2).max(150).required(),
  description: Joi.string().allow('', null).max(2000),
  address: Joi.string().allow('', null).max(300),
  city: Joi.string().allow('', null).max(100),
  state: Joi.string().allow('', null).max(100),
  country: Joi.string().max(100).default('India'),
  phone: Joi.string().allow('', null).max(30),
  email: Joi.string().email({ tlds: { allow: false } }).allow('', null).max(150),
  website: Joi.string().allow('', null).max(255),
  logoUrl: Joi.string().allow('', null).max(500),
  coverImageUrl: Joi.string().allow('', null).max(500),
  welcomeMessage: Joi.string().min(2).max(500).required(),
  welcomeMessageHi: Joi.string().allow('', null).max(500),
  welcomeMessageMr: Joi.string().allow('', null).max(500),
  taxName: Joi.string().min(1).max(50).default('GST'),
  taxRate: Joi.number().min(0).max(50).precision(2).default(5),
  serviceChargeRate: Joi.number().min(0).max(30).precision(2).default(0),
  currencyCode: Joi.string().min(2).max(10).default('INR'),
  currencySymbol: Joi.string().min(1).max(10).default('₹'),
  defaultLanguage: Joi.string().valid('en', 'mr', 'hi').default('en'),
  enabledLanguages: Joi.array().items(Joi.string().valid('en', 'mr', 'hi')).min(1).required(),
  estimatedPrepMinutes: Joi.number().integer().min(1).max(180).default(20),
  serviceRequestCooldownSeconds: Joi.number().integer().min(10).max(1800).default(120),
  openingHours: Joi.object().unknown(true).default({}),
  autoAcceptOrders: Joi.boolean().default(false)
});

module.exports = {
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  createRestaurantSchema,
  updateRestaurantStatusSchema,
  updateSubscriptionSchema,
  createPlanSchema,
  categorySchema,
  foodItemSchema,
  tableSchema,
  tableStatusSchema,
  placeOrderSchema,
  createServiceRequestSchema,
  updateOrderStatusSchema,
  updateServiceRequestStatusSchema,
  createStaffSchema,
  updateStaffSchema,
  resetStaffPasswordSchema,
  updateSettingsSchema
};
