const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../../apps/admin/.env') });

async function init() {
  const connection = await mysql.createConnection(process.env.DATABASE_URL);
  console.log('Connected to MySQL successfully!');

  await connection.query(`
    CREATE TABLE IF NOT EXISTS community_questions (
      id VARCHAR(36) PRIMARY KEY,
      store_id VARCHAR(36) NOT NULL,
      slug VARCHAR(255) NOT NULL,
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      plant_name VARCHAR(191) NOT NULL,
      topic_id VARCHAR(50) NOT NULL DEFAULT 'yellow-leaves',
      author_name VARCHAR(191) NOT NULL,
      author_city VARCHAR(191) DEFAULT 'Kolkata',
      photo MEDIUMTEXT,
      upvotes INT NOT NULL DEFAULT 1,
      is_approved BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_store (store_id),
      INDEX idx_slug (slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS community_answers (
      id VARCHAR(36) PRIMARY KEY,
      question_id VARCHAR(36) NOT NULL,
      author_name VARCHAR(191) NOT NULL,
      author_city VARCHAR(191),
      body TEXT NOT NULL,
      photo MEDIUMTEXT,
      upvotes INT NOT NULL DEFAULT 0,
      is_official_nursery BOOLEAN NOT NULL DEFAULT FALSE,
      nursery_name VARCHAR(191),
      nursery_avatar TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_question (question_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS journal_articles (
      id VARCHAR(36) PRIMARY KEY,
      store_id VARCHAR(36) NOT NULL,
      slug VARCHAR(255) NOT NULL,
      title VARCHAR(255) NOT NULL,
      excerpt TEXT NOT NULL,
      category_id VARCHAR(50) NOT NULL DEFAULT 'seasonal-care',
      cover_image TEXT NOT NULL,
      hero_caption VARCHAR(255),
      author_name VARCHAR(191) NOT NULL DEFAULT 'Abhay Sen',
      author_role VARCHAR(191) DEFAULT 'Founder & Master Grower',
      author_bio TEXT,
      author_avatar TEXT,
      read_time VARCHAR(50) DEFAULT '4 min read',
      lead_paragraph TEXT,
      body_paragraphs MEDIUMTEXT,
      steps_heading VARCHAR(255),
      steps MEDIUMTEXT,
      care_tip TEXT,
      featured_product_slugs TEXT,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_store (store_id),
      INDEX idx_slug (slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('Tables community_questions, community_answers, journal_articles created successfully in MySQL!');
  await connection.end();
}

init().catch(err => {
  console.error('Error initializing tables:', err);
  process.exit(1);
});
