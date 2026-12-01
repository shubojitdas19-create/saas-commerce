const path = require('path');
const mysql = require(require.resolve('mysql2/promise', { paths: [path.resolve('apps/admin')] }));
const crypto = require('crypto');

const STORE_ID = '2721d18f-21b0-440c-86e2-deba28965d0d'; // abhays-roof-garden

async function seed() {
  const conn = await mysql.createConnection('mysql://cfacijgr_admin:Jstar%40890@66.116.227.244:3306/cfacijgr_saas');

  console.log('Connected to MySQL. Fetching categories and sellers...');
  const [categories] = await conn.execute('SELECT id, name, slug FROM categories WHERE store_id = ?', [STORE_ID]);
  const [sellers] = await conn.execute('SELECT id, name, slug FROM sellers WHERE store_id = ?', [STORE_ID]);

  const catMap = {};
  categories.forEach(c => catMap[c.slug] = c.id);

  const sellerMap = {};
  sellers.forEach(s => sellerMap[s.slug] = s.id);

  console.log('Categories:', catMap);
  console.log('Sellers:', sellerMap);

  // Seller Slugs in DB:
  // eden-green-nursery -> 462e63c3-d38f-4f90-b1fe-55607d0397d4
  // bengal-bonsai-studio -> 3b26ff07-5ab7-4fb1-b292-921f2e251198
  // salt-lake-succulents -> 387288b5-03a8-41ff-b422-7136e19733cb

  const productsData = [
    {
      name: 'Monstera Deliciosa',
      slug: 'monstera-deliciosa',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'indoor-plants',
      sellerSlug: null, // In-house / Flagship
      description: 'A sculptural tropical favourite with glossy, fenestrated leaves. Rooftop-acclimatised and ready to bring a little jungle home.',
      basePrice: 649.00,
      discountPrice: 899.00,
      isFeatured: true,
      image: '/images/monstera.png',
      gallery: ['/images/monstera.png', '/images/stage-monstera.png'],
      specs: {
        tag: '014',
        botanical: 'Monstera deliciosa',
        careSummary: { light: 'Bright indirect', water: 'Once a week', difficulty: 1, petFriendly: false, airPurifying: true },
        filters: ['all', 'beginner', 'air-purifier'],
        badge: 'Bestseller',
        rating: 4.9,
        reviewsCount: 412
      },
      sizes: [
        { label: 'S', price: 649, height: '25–35 cm' },
        { label: 'M', price: 899, height: '45–60 cm' },
        { label: 'L', price: 1499, height: '75–90 cm' },
      ]
    },
    {
      name: 'Peace Lily',
      slug: 'peace-lily',
      brand: 'Eden Green Rooftop Nursery',
      categorySlug: 'indoor-plants',
      sellerSlug: 'eden-green-nursery',
      description: 'Elegant deep-green leaves and graceful white blooms make this forgiving plant a calm, beautiful fit for softer-lit rooms.',
      basePrice: 449.00,
      discountPrice: 649.00,
      isFeatured: true,
      image: '/images/peace-lily.png',
      gallery: ['/images/peace-lily.png', '/images/stage-peace-lily.png'],
      specs: {
        tag: '027',
        botanical: 'Spathiphyllum wallisii',
        careSummary: { light: 'Low light', water: 'Every 5–7 days', difficulty: 2, petFriendly: false, airPurifying: true },
        filters: ['all', 'low-light', 'air-purifier'],
        badge: 'Air purifier',
        rating: 4.8,
        reviewsCount: 268
      },
      sizes: [
        { label: 'S', price: 449, height: '20–30 cm' },
        { label: 'M', price: 649, height: '35–45 cm' },
        { label: 'L', price: 999, height: '55–70 cm' },
      ]
    },
    {
      name: 'Golden Money Plant',
      slug: 'golden-money-plant',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'climbers-creepers',
      sellerSlug: null,
      description: 'A cheerful trailing vine with golden variegation that adapts to a range of light and is easy to grow from cuttings.',
      basePrice: 249.00,
      discountPrice: 399.00,
      isFeatured: true,
      image: '/images/pothos.png',
      gallery: ['/images/pothos.png'],
      specs: {
        tag: '003',
        botanical: 'Epipremnum aureum',
        careSummary: { light: 'Low light', water: 'Once a week', difficulty: 1, petFriendly: false, airPurifying: true },
        filters: ['all', 'beginner', 'low-light', 'air-purifier'],
        rating: 4.9,
        reviewsCount: 587
      },
      sizes: [
        { label: 'S', price: 249, height: '20–30 cm' },
        { label: 'M', price: 399, height: '35–50 cm' },
        { label: 'L', price: 649, height: '55–75 cm' },
      ]
    },
    {
      name: 'Areca Palm',
      slug: 'areca-palm',
      brand: 'Eden Green Rooftop Nursery',
      categorySlug: 'indoor-plants',
      sellerSlug: 'eden-green-nursery',
      description: 'Feathery, arching fronds bring a bright tropical feel to living spaces. A lush statement plant that enjoys a light corner.',
      basePrice: 549.00,
      discountPrice: 849.00,
      isFeatured: true,
      image: '/images/areca-palm.png',
      gallery: ['/images/areca-palm.png', '/images/stage-areca.png'],
      specs: {
        tag: '041',
        botanical: 'Dypsis lutescens',
        careSummary: { light: 'Bright indirect', water: 'Twice a week', difficulty: 2, petFriendly: true, airPurifying: true },
        filters: ['all', 'beginner', 'pet-friendly', 'air-purifier'],
        rating: 4.7,
        reviewsCount: 193
      },
      sizes: [
        { label: 'S', price: 549, height: '35–45 cm' },
        { label: 'M', price: 849, height: '60–75 cm' },
        { label: 'L', price: 1349, height: '90–120 cm' },
      ]
    },
    {
      name: 'Lucky Jade',
      slug: 'lucky-jade',
      brand: 'Salt Lake Succulent Studio',
      categorySlug: 'succulents',
      sellerSlug: 'salt-lake-succulents',
      description: 'A compact, sun-loving succulent with plump leaves and a tree-like shape. A thoughtful gift and a steady companion for bright windowsills.',
      basePrice: 299.00,
      discountPrice: 449.00,
      isFeatured: true,
      image: '/images/jade.png',
      gallery: ['/images/jade.png'],
      specs: {
        tag: '019',
        botanical: 'Crassula ovata',
        careSummary: { light: 'Full sun', water: 'Every 2–3 weeks', difficulty: 1, petFriendly: false, airPurifying: false },
        filters: ['all', 'beginner', 'succulents'],
        badge: 'Gift pick',
        rating: 4.8,
        reviewsCount: 341
      },
      sizes: [
        { label: 'S', price: 299, height: '10–15 cm' },
        { label: 'M', price: 449, height: '18–25 cm' },
        { label: 'L', price: 749, height: '30–40 cm' },
      ]
    },
    {
      name: 'Red Hibiscus',
      slug: 'red-hibiscus',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'flowering',
      sellerSlug: null,
      description: 'A sun-loving flowering shrub with vivid red blooms that brings colour to balconies, patios and bright outdoor spaces.',
      basePrice: 349.00,
      discountPrice: 549.00,
      isFeatured: true,
      image: '/images/hibiscus.png',
      gallery: ['/images/hibiscus.png'],
      specs: {
        tag: '052',
        botanical: 'Hibiscus rosa-sinensis',
        careSummary: { light: 'Full sun', water: 'Every 1–2 days in warm weather', difficulty: 3, petFriendly: true, airPurifying: false },
        filters: ['all', 'flowering', 'pet-friendly'],
        badge: 'In bloom',
        rating: 4.7,
        reviewsCount: 156
      },
      sizes: [
        { label: 'S', price: 349, height: '25–35 cm' },
        { label: 'M', price: 549, height: '45–60 cm' },
        { label: 'L', price: 899, height: '70–90 cm' },
      ]
    },
    {
      name: 'Snake Plant',
      slug: 'snake-plant',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'indoor-plants',
      sellerSlug: null,
      description: 'Architectural upright leaves and forgiving care make this a dependable choice for bedrooms, offices and new plant parents.',
      basePrice: 299.00,
      discountPrice: 499.00,
      isFeatured: true,
      image: '/images/snake-plant.png',
      gallery: ['/images/snake-plant.png'],
      specs: {
        tag: '008',
        botanical: 'Dracaena trifasciata',
        careSummary: { light: 'Low light', water: 'Every 2–3 weeks', difficulty: 1, petFriendly: false, airPurifying: true },
        filters: ['all', 'beginner', 'low-light', 'air-purifier'],
        badge: 'Indestructible',
        rating: 4.9,
        reviewsCount: 832
      },
      sizes: [
        { label: 'S', price: 299, height: '20–30 cm' },
        { label: 'M', price: 499, height: '40–55 cm' },
        { label: 'L', price: 899, height: '70–90 cm' },
      ]
    },
    {
      name: 'Spider Plant',
      slug: 'spider-plant',
      brand: 'Eden Green Rooftop Nursery',
      categorySlug: 'indoor-plants',
      sellerSlug: 'eden-green-nursery',
      description: 'A lively, pet-friendly plant with arching striped leaves and baby plantlets that is easy to share and easy to love.',
      basePrice: 199.00,
      discountPrice: 349.00,
      isFeatured: true,
      image: '/images/spider-plant.png',
      gallery: ['/images/spider-plant.png'],
      specs: {
        tag: '022',
        botanical: 'Chlorophytum comosum',
        careSummary: { light: 'Bright indirect', water: 'Once a week', difficulty: 1, petFriendly: true, airPurifying: true },
        filters: ['all', 'beginner', 'pet-friendly', 'air-purifier'],
        badge: 'Fast grower',
        rating: 4.8,
        reviewsCount: 415
      },
      sizes: [
        { label: 'S', price: 199, height: '15–20 cm' },
        { label: 'M', price: 349, height: '25–35 cm' },
        { label: 'L', price: 549, height: '40–55 cm' },
      ]
    },
    // Accessories
    {
      name: 'The Green Gift Set',
      slug: 'green-gift-set',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'gifting-sets',
      sellerSlug: null,
      description: 'Plant, ceramic pot & care card in a ribbon box. Perfect thoughtful gift for housewarmings and birthdays.',
      basePrice: 899.00,
      discountPrice: 1199.00,
      isFeatured: true,
      image: '/images/gifting.jpg',
      gallery: ['/images/gifting.jpg'],
      specs: {
        badge: 'Perfect Gift',
        type: 'accessory'
      },
      sizes: [
        { label: 'Standard', price: 899, height: 'Complete Set' }
      ]
    },
    {
      name: 'Minimalist Ceramic Pot',
      slug: 'minimalist-ceramic-pot',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'pots-planters',
      sellerSlug: null,
      description: 'Matte white finish with drainage hole and tray. 6 inch diameter, ideal for succulents and indoor greens.',
      basePrice: 299.00,
      discountPrice: 399.00,
      isFeatured: false,
      image: '/images/pot-white.jpg',
      gallery: ['/images/pot-white.jpg'],
      specs: {
        type: 'pot',
        diameter: '6 inch'
      },
      sizes: [
        { label: '6 inch', price: 299, height: '6 inch' }
      ]
    },
    {
      name: 'Classic Terracotta',
      slug: 'classic-terracotta',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'pots-planters',
      sellerSlug: null,
      description: 'Breathable, porous clay pot for healthy roots and optimal aeration. 6 inch diameter.',
      basePrice: 199.00,
      discountPrice: 249.00,
      isFeatured: false,
      image: '/images/pot-terracotta.jpg',
      gallery: ['/images/pot-terracotta.jpg'],
      specs: {
        type: 'pot',
        diameter: '6 inch'
      },
      sizes: [
        { label: '6 inch', price: 199, height: '6 inch' }
      ]
    },
    {
      name: 'Organic Plant Food',
      slug: 'organic-plant-food',
      brand: "Abhay's Flagship Nursery",
      categorySlug: 'herbs-edibles',
      sellerSlug: null,
      description: 'Liquid bio-fertilizer for lush, vibrant foliage and strong root growth. 250ml concentrated formula.',
      basePrice: 149.00,
      discountPrice: 199.00,
      isFeatured: false,
      image: '/images/fertilizer.jpg',
      gallery: ['/images/fertilizer.jpg'],
      specs: {
        type: 'fertilizer',
        volume: '250ml'
      },
      sizes: [
        { label: '250ml', price: 149, height: '250ml Bottle' }
      ]
    }
  ];

  for (const p of productsData) {
    const productId = crypto.randomUUID();
    const categoryId = catMap[p.categorySlug] || null;
    const sellerId = p.sellerSlug ? (sellerMap[p.sellerSlug] || null) : null;

    console.log(`Inserting product: ${p.name} (sellerId: ${sellerId}, categoryId: ${categoryId})`);

    await conn.execute(
      `INSERT INTO products (id, store_id, category_id, seller_id, brand, name, slug, description, base_price, discount_price, is_featured, is_archived, approval_status, specifications, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW(), NOW())`,
      [
        productId,
        STORE_ID,
        categoryId,
        sellerId,
        p.brand,
        p.name,
        p.slug,
        p.description,
        p.basePrice,
        p.discountPrice,
        p.isFeatured ? 1 : 0,
        0,
        JSON.stringify(p.specs)
      ]
    );

    // Insert Media
    for (let i = 0; i < p.gallery.length; i++) {
      await conn.execute(
        `INSERT INTO product_media (id, product_id, url, media_type, sort_order)
         VALUES (?, ?, ?, 'image', ?)`,
        [crypto.randomUUID(), productId, p.gallery[i], i]
      );
    }

    // Insert Variants
    for (const v of p.sizes) {
      await conn.execute(
        `INSERT INTO product_variants (id, product_id, title, price_override, stock_quantity)
         VALUES (?, ?, ?, ?, 50)`,
        [crypto.randomUUID(), productId, v.label, v.price]
      );
    }
  }

  console.log('Seeding completed successfully!');
  await conn.end();
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
