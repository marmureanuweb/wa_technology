// Sample banners matching the $jsonSchema validator from 20260807104216-banners_table.js.
// Numbers inserted via the Node driver are encoded as int32, satisfying `priority: { bsonType: 'int' }`.
const now = new Date();

const banners = [
  {
    title: 'Summer Sale',
    image_url: 'https://cdn.example.com/banners/summer-sale.jpg',
    target_url: 'https://example.com/promotions/summer-sale',
    priority: 10,
    is_active: true,
    start_date: new Date('2026-06-01T00:00:00Z'),
    end_date: new Date('2026-08-31T23:59:59Z'),
    created_at: now,
    updated_at: now,
  },
  {
    title: 'New Collection',
    image_url: 'https://cdn.example.com/banners/new-collection.jpg',
    target_url: 'https://example.com/collections/new',
    priority: 5,
    is_active: true,
    start_date: null,
    end_date: null,
    created_at: now,
    updated_at: now,
  },
  {
    title: 'Free Shipping Weekend',
    image_url: 'https://cdn.example.com/banners/free-shipping.jpg',
    target_url: 'https://example.com/shipping',
    priority: 8,
    is_active: true,
    start_date: new Date('2026-07-10T00:00:00Z'),
    end_date: new Date('2026-07-12T23:59:59Z'),
    created_at: now,
    updated_at: now,
  },
  {
    title: 'Black Friday Teaser',
    image_url: 'https://cdn.example.com/banners/black-friday.jpg',
    target_url: 'https://example.com/black-friday',
    priority: 0,
    is_active: false,
    start_date: new Date('2026-11-20T00:00:00Z'),
    end_date: new Date('2026-11-30T23:59:59Z'),
    created_at: now,
    updated_at: now,
  },
  {
    title: 'Newsletter Signup',
    image_url: 'https://cdn.example.com/banners/newsletter.jpg',
    target_url: 'https://example.com/newsletter',
    priority: 1,
    is_active: true,
    start_date: null,
    end_date: null,
    created_at: now,
    updated_at: now,
  },
];

module.exports = {
  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async up(db, client) {
    await db.collection('banners').insertMany(banners);
  },

  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async down(db, client) {
    await db.collection('banners').deleteMany({
      title: { $in: banners.map((banner) => banner.title) },
    });
  },
};
