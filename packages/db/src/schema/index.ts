import {
  mysqlTable,
  varchar,
  text,
  decimal,
  int,
  timestamp,
  boolean,
  mysqlEnum,
  json,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

// ---------------------------------------------------------
// 1. STORES (TENANTS)
// ---------------------------------------------------------
export const stores = mysqlTable("stores", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 191 }).notNull(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  logoUrl: text("logo_url"),
  currency: varchar("currency", { length: 10 }).default("INR").notNull(),
  apiKey: varchar("api_key", { length: 64 }).notNull().unique(),
  isQuoteBased: boolean("is_quote_based").default(false).notNull(), // NEW: Toggle for Quote flow
  storeModel: mysqlEnum("store_model", ["single_vendor", "marketplace"]).default("single_vendor").notNull(), // "single_vendor" | "marketplace"
  googlePlaceId: varchar("google_place_id", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 2. USERS (Super Admin, Store Owners, Customers)
// ---------------------------------------------------------
export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }),
  name: varchar("name", { length: 191 }).notNull(),
  email: varchar("email", { length: 191 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: mysqlEnum("role", ["super_admin", "tenant_admin", "seller", "customer"]).default("tenant_admin").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 2B. SELLERS / VENDORS (MARKETPLACE MODEL)
// ---------------------------------------------------------
export const sellers = mysqlTable("sellers", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 36 }).references(() => users.id, { onDelete: "set null" }),
  name: varchar("name", { length: 191 }).notNull(),
  slug: varchar("slug", { length: 191 }).notNull(),
  logoUrl: text("logo_url"),
  bannerUrl: text("banner_url"),
  tagline: varchar("tagline", { length: 255 }),
  bio: text("bio"),
  specialty: varchar("specialty", { length: 191 }),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 100 }),
  pincode: varchar("pincode", { length: 20 }),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 191 }),
  commissionRate: decimal("commission_rate", { precision: 5, scale: 2 }).default("0.00").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "suspended", "rejected"]).default("pending").notNull(),
  isVerified: boolean("is_verified").default(false).notNull(),
  rating: decimal("rating", { precision: 3, scale: 2 }).default("5.00").notNull(),
  bankDetails: json("bank_details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 2C. SELLER APPLICATIONS (PUBLIC /SELL ONBOARDING)
// ---------------------------------------------------------
export const sellerApplications = mysqlTable("seller_applications", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  businessName: varchar("business_name", { length: 191 }).notNull(),
  ownerName: varchar("owner_name", { length: 191 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 191 }).notNull(),
  businessType: varchar("business_type", { length: 100 }),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  pincode: varchar("pincode", { length: 20 }),
  specialties: json("specialties"),
  photos: json("photos"),
  notes: text("notes"),
  status: mysqlEnum("status", ["pending", "reviewed", "approved", "rejected"]).default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 3. CATEGORIES
// ---------------------------------------------------------
export const categories = mysqlTable("categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 191 }).notNull(),
  slug: varchar("slug", { length: 191 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 4. PRODUCTS
// ---------------------------------------------------------
export const products = mysqlTable("products", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  categoryId: varchar("category_id", { length: 36 }).references(() => categories.id, { onDelete: "set null" }),
  sellerId: varchar("seller_id", { length: 36 }).references(() => sellers.id, { onDelete: "set null" }), // Marketplace vendor attribution
  brand: varchar("brand", { length: 191 }), // NEW: Brand field
  name: varchar("name", { length: 191 }).notNull(),
  slug: varchar("slug", { length: 191 }).notNull(),
  description: text("description"),
  basePrice: decimal("base_price", { precision: 10, scale: 2 }).notNull(),
  discountPrice: decimal("discount_price", { precision: 10, scale: 2 }),
  isFeatured: boolean("is_featured").default(false).notNull(),
  isArchived: boolean("is_archived").default(false).notNull(),
  approvalStatus: mysqlEnum("approval_status", ["draft", "pending_review", "approved", "rejected"]).default("approved").notNull(),
  specifications: json("specifications"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 5. PRODUCT MEDIA (Photos & Videos)
// ---------------------------------------------------------
export const productMedia = mysqlTable("product_media", {
  id: varchar("id", { length: 36 }).primaryKey(),
  productId: varchar("product_id", { length: 36 }).notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  mediaType: mysqlEnum("media_type", ["image", "video"]).default("image").notNull(),
  sortOrder: int("sort_order").default(0).notNull(),
});

// ---------------------------------------------------------
// 6. PRODUCT VARIANTS (Sizes, Colors, Stock)
// ---------------------------------------------------------
export const productVariants = mysqlTable("product_variants", {
  id: varchar("id", { length: 36 }).primaryKey(),
  productId: varchar("product_id", { length: 36 }).notNull().references(() => products.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 100 }).notNull(),
  sku: varchar("sku", { length: 100 }),
  priceOverride: decimal("price_override", { precision: 10, scale: 2 }),
  stockQuantity: int("stock_quantity").default(0).notNull(),
  imageId: varchar("image_id", { length: 36 }), // NEW: Links to product_media id
});

// ---------------------------------------------------------
// 7. ORDERS (UPDATED WITH TIMELINE DATES & ENUMS)
// ---------------------------------------------------------
export const orders = mysqlTable("orders", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  orderNumber: varchar("order_number", { length: 50 }).notNull(),
  customerName: varchar("customer_name", { length: 191 }).notNull(),
  customerEmail: varchar("customer_email", { length: 191 }).notNull(),
  customerPhone: varchar("customer_phone", { length: 20 }).notNull(),
  shippingAddress: text("shipping_address").notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "processing", "dispatched", "shipped", "delivered", "cancelled"]).default("pending").notNull(),
  paymentStatus: mysqlEnum("payment_status", ["unpaid", "paid", "refunded"]).default("unpaid").notNull(),
  paymentMethod: varchar("payment_method", { length: 50 }).notNull(),
  acceptedAt: timestamp("accepted_at"),
  dispatchedAt: timestamp("dispatched_at"),
  deliveredAt: timestamp("delivered_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 8. ORDER ITEMS
// ---------------------------------------------------------
export const orderItems = mysqlTable("order_items", {
  id: varchar("id", { length: 36 }).primaryKey(),
  orderId: varchar("order_id", { length: 36 }).notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: varchar("product_id", { length: 36 }).notNull().references(() => products.id),
  variantId: varchar("variant_id", { length: 36 }).references(() => productVariants.id),
  sellerId: varchar("seller_id", { length: 36 }).references(() => sellers.id, { onDelete: "set null" }), // Individual vendor fulfillment
  quantity: int("quantity").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  personalization: json("personalization"),
  fulfillmentStatus: mysqlEnum("fulfillment_status", ["pending", "processing", "dispatched", "delivered", "cancelled"]).default("pending").notNull(),
});

// ---------------------------------------------------------
// LEADS
// ---------------------------------------------------------
export const leads = mysqlTable("leads", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 191 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  address: text("address").notNull(),
  message: text("message"), 
  status: mysqlEnum("status", ["new", "contacted", "resolved"]).default("new").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 9. SAAS SUBSCRIPTIONS
// ---------------------------------------------------------
export const subscriptions = mysqlTable("subscriptions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  plan: varchar("plan", { length: 50 }).notNull().default("Starter"),
  billingCycle: varchar("billing_cycle", { length: 50 }).notNull().default("Monthly"),
  status: varchar("status", { length: 50 }).notNull().default("Active"),
  nextBillingDate: timestamp("next_billing_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 10. STORE CONFIGURATION
// ---------------------------------------------------------
export const storeSettings = mysqlTable("store_settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().unique().references(() => stores.id, { onDelete: "cascade" }),
  customDomain: varchar("custom_domain", { length: 191 }),
  themeColor: varchar("theme_color", { length: 50 }).default("#000000"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0.00"),
  flatShippingRate: decimal("flat_shipping_rate", { precision: 10, scale: 2 }).default("0.00"),
  isCodEnabled: boolean("is_cod_enabled").default(true).notNull(),
  
  // NEW: Tenant Payment Gateway Credentials
  paymentProvider: varchar("payment_provider", { length: 50 }).default("none").notNull(), // 'razorpay', 'stripe', 'cashfree', 'none'
  gatewayKeyId: varchar("gateway_key_id", { length: 255 }), // Public API Key (safe for frontend)
  gatewaySecret: text("gateway_secret"), // Private API Secret (MUST BE ENCRYPTED IN DB)
  webhookSecret: text("webhook_secret"), // Webhook Verification Secret (MUST BE ENCRYPTED IN DB)

  // NEW: Per-Store Branded Email & WhatsApp (Fast2SMS) Configuration
  customFromName: varchar("custom_from_name", { length: 120 }),
  customFromEmail: varchar("custom_from_email", { length: 191 }),
  customReplyToEmail: varchar("custom_reply_to_email", { length: 191 }),
  suppressVanijOrderEmail: boolean("suppress_vanij_order_email").default(false).notNull(),
  resendApiKey: text("resend_api_key"), // Encrypted per-store Resend API key
  whatsappProvider: varchar("whatsapp_provider", { length: 50 }).default("none").notNull(), // 'fast2sms', 'none'
  fast2smsApiKey: text("fast2sms_api_key"), // Encrypted Fast2SMS API key
  whatsappNumber: varchar("whatsapp_number", { length: 30 }),
  whatsappPhoneNumberId: varchar("whatsapp_phone_number_id", { length: 100 }),
  whatsappWabaId: varchar("whatsapp_waba_id", { length: 100 }),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 11. DISCOUNT COUPONS
// ---------------------------------------------------------
export const coupons = mysqlTable("coupons", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 191 }).notNull(),
  discountType: varchar("discount_type", { length: 50 }).notNull(),
  discountValue: decimal("discount_value", { precision: 10, scale: 2 }).notNull(),
  usageLimit: int("usage_limit"),
  usedCount: int("used_count").default(0).notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 12. PAYMENTS & TRANSACTIONS
// ---------------------------------------------------------
export const payments = mysqlTable("payments", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  orderId: varchar("order_id", { length: 36 }).notNull().references(() => orders.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 100 }).notNull(),
  transactionId: varchar("transaction_id", { length: 191 }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("INR").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("Pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ---------------------------------------------------------
// 13. REVIEWS
// ---------------------------------------------------------
export const reviews = mysqlTable("reviews", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  customerName: varchar("customer_name", { length: 191 }).notNull(),
  email: varchar("email", { length: 191 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  location: varchar("location", { length: 191 }),
  rating: int("rating").notNull(),
  text: text("text").notNull(),
  adminReply: text("admin_reply"),
  isVisible: boolean("is_visible").default(true).notNull(),
  isVerified: boolean("is_verified").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 14. PASSWORD RESETS (OTP)
// ---------------------------------------------------------
export const passwordResets = mysqlTable("password_resets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 191 }).notNull(),
  otpHash: varchar("otp_hash", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  isUsed: boolean("is_used").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 15. COMMUNITY PLANT CARE CLINIC (Q&A)
// ---------------------------------------------------------
export const communityQuestions = mysqlTable("community_questions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  slug: varchar("slug", { length: 255 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body").notNull(),
  plantName: varchar("plant_name", { length: 191 }).notNull(),
  topicId: varchar("topic_id", { length: 50 }).notNull().default("yellow-leaves"),
  authorName: varchar("author_name", { length: 191 }).notNull(),
  authorCity: varchar("author_city", { length: 191 }).default("Kolkata"),
  photo: text("photo"),
  upvotes: int("upvotes").default(1).notNull(),
  isApproved: boolean("is_approved").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const communityAnswers = mysqlTable("community_answers", {
  id: varchar("id", { length: 36 }).primaryKey(),
  questionId: varchar("question_id", { length: 36 }).notNull().references(() => communityQuestions.id, { onDelete: "cascade" }),
  authorName: varchar("author_name", { length: 191 }).notNull(),
  authorCity: varchar("author_city", { length: 191 }),
  body: text("body").notNull(),
  photo: text("photo"),
  upvotes: int("upvotes").default(0).notNull(),
  isOfficialNursery: boolean("is_official_nursery").default(false).notNull(),
  nurseryName: varchar("nursery_name", { length: 191 }),
  nurseryAvatar: text("nursery_avatar"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// 16. JOURNAL ARTICLES & PLANT CARE BLOGS
// ---------------------------------------------------------
export const journalArticles = mysqlTable("journal_articles", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  slug: varchar("slug", { length: 255 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  excerpt: text("excerpt").notNull(),
  categoryId: varchar("category_id", { length: 50 }).notNull().default("seasonal-care"),
  coverImage: text("cover_image").notNull(),
  heroCaption: varchar("hero_caption", { length: 255 }),
  authorName: varchar("author_name", { length: 191 }).notNull().default("Abhay Sen"),
  authorRole: varchar("author_role", { length: 191 }).default("Founder & Master Grower"),
  authorBio: text("author_bio"),
  authorAvatar: text("author_avatar"),
  readTime: varchar("read_time", { length: 50 }).default("4 min read"),
  leadParagraph: text("lead_paragraph"),
  bodyParagraphs: text("body_paragraphs"),
  stepsHeading: varchar("steps_heading", { length: 255 }),
  steps: text("steps"),
  careTip: text("care_tip"),
  featuredProductSlugs: text("featured_product_slugs"),
  isPublished: boolean("is_published").default(true).notNull(),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------
// RELATIONS
// ---------------------------------------------------------
export const storesRelations = relations(stores, ({ one, many }) => ({
  products: many(products),
  categories: many(categories),
  orders: many(orders),
  users: many(users),
  sellers: many(sellers),
  sellerApplications: many(sellerApplications),
  coupons: many(coupons),
  leads: many(leads),
  payments: many(payments),
  reviews: many(reviews), // <-- ADD THIS LINE
  communityQuestions: many(communityQuestions),
  journalArticles: many(journalArticles),
  subscription: one(subscriptions, { fields: [stores.id], references: [subscriptions.storeId] }),
  settings: one(storeSettings, { fields: [stores.id], references: [storeSettings.storeId] }),
}));

export const usersRelations = relations(users, ({ one }) => ({
  store: one(stores, { fields: [users.storeId], references: [stores.id] }),
  seller: one(sellers, { fields: [users.id], references: [sellers.userId] }),
}));

export const sellersRelations = relations(sellers, ({ one, many }) => ({
  store: one(stores, { fields: [sellers.storeId], references: [stores.id] }),
  user: one(users, { fields: [sellers.userId], references: [users.id] }),
  products: many(products),
  orderItems: many(orderItems),
}));

export const sellerApplicationsRelations = relations(sellerApplications, ({ one }) => ({
  store: one(stores, { fields: [sellerApplications.storeId], references: [stores.id] }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  store: one(stores, { fields: [subscriptions.storeId], references: [stores.id] }),
}));

export const storeSettingsRelations = relations(storeSettings, ({ one }) => ({
  store: one(stores, { fields: [storeSettings.storeId], references: [stores.id] }),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  store: one(stores, { fields: [products.storeId], references: [stores.id] }),
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  seller: one(sellers, { fields: [products.sellerId], references: [sellers.id] }),
  media: many(productMedia),
  variants: many(productVariants),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
  variant: one(productVariants, { fields: [orderItems.variantId], references: [productVariants.id] }),
  seller: one(sellers, { fields: [orderItems.sellerId], references: [sellers.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  store: one(stores, { fields: [orders.storeId], references: [stores.id] }),
  items: many(orderItems),
  payments: many(payments),
}));

export const couponsRelations = relations(coupons, ({ one }) => ({
  store: one(stores, { fields: [coupons.storeId], references: [stores.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  store: one(stores, { fields: [payments.storeId], references: [stores.id] }),
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));

export const productMediaRelations = relations(productMedia, ({ one }) => ({
  product: one(products, { 
    fields: [productMedia.productId], 
    references: [products.id] 
  }),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  store: one(stores, { fields: [reviews.storeId], references: [stores.id] }),
}));

export const communityQuestionsRelations = relations(communityQuestions, ({ one, many }) => ({
  store: one(stores, { fields: [communityQuestions.storeId], references: [stores.id] }),
  answers: many(communityAnswers),
}));

export const communityAnswersRelations = relations(communityAnswers, ({ one }) => ({
  question: one(communityQuestions, { fields: [communityAnswers.questionId], references: [communityQuestions.id] }),
}));

// ---------------------------------------------------------
// 19. STORE MESSAGES (BRANDED EMAIL & WHATSAPP INBOX / LOGS)
// ---------------------------------------------------------
export const storeMessages = mysqlTable("store_messages", {
  id: varchar("id", { length: 36 }).primaryKey(),
  storeId: varchar("store_id", { length: 36 }).notNull().references(() => stores.id, { onDelete: "cascade" }),
  channel: varchar("channel", { length: 20 }).notNull(), // 'email' | 'whatsapp'
  direction: varchar("direction", { length: 20 }).notNull(), // 'inbound' | 'outbound'
  fromAddress: varchar("from_address", { length: 191 }).notNull(),
  toAddress: varchar("to_address", { length: 191 }).notNull(),
  subject: varchar("subject", { length: 255 }),
  body: text("body").notNull(),
  htmlBody: text("html_body"),
  status: varchar("status", { length: 50 }).default("sent").notNull(),
  externalId: varchar("external_id", { length: 191 }),
  orderNumber: varchar("order_number", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const storeMessagesRelations = relations(storeMessages, ({ one }) => ({
  store: one(stores, { fields: [storeMessages.storeId], references: [stores.id] }),
}));

export const journalArticlesRelations = relations(journalArticles, ({ one }) => ({
  store: one(stores, { fields: [journalArticles.storeId], references: [stores.id] }),
}));
