import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const STORE_ID = 'store-souq-default';

const products = [
  ['prod-souq-01', '/images/souq_default_product.jpg?v=19', 50],
  ['prod-souq-02', '/images/souq_default_hero_2.jpg?v=19', 35],
  ['prod-souq-03', '/images/souq_default_cat_accessories.jpg?v=19', 60],
  ['prod-souq-04', '/images/souq_default_cat_bags.jpg?v=19', 40],
];

const cats = [
  ['cat-souq-01', '/images/souq_default_cat_accessories.jpg?v=19'],
  ['cat-souq-02', '/images/souq_default_hero_2.jpg?v=19'],
  ['cat-souq-03', '/images/souq_default_cat_bags.jpg?v=19'],
];

async function main() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    port: Number(process.env.DB_PORT || 3306),
    ssl: { rejectUnauthorized: false },
  });

  for (const [id, image_url, stock] of products) {
    const gallery = JSON.stringify([image_url]);
    await c.query(
      `UPDATE products
       SET image_url = ?, gallery_urls = ?, stock = ?, is_featured = 1, is_active = 1,
           status = 'published', updated_at = NOW()
       WHERE id = ? AND store_id = ?`,
      [image_url, gallery, stock, id, STORE_ID],
    );
    console.log('product', id, image_url);
  }

  for (const [id, image_url] of cats) {
    await c.query(`UPDATE categories SET image_url = ? WHERE id = ? AND store_id = ?`, [
      image_url,
      id,
      STORE_ID,
    ]);
    console.log('category', id);
  }

  await c.query(`UPDATE stores SET products_count = 4 WHERE id = ?`, [STORE_ID]);
  console.log('done');
  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
