module.exports = {
  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async up(db, client) {
    // MongoDB equivalent of the "banners" table.
    // `_id` (ObjectId) acts as the primary key, matching the ObjectId usage in src/index.ts.
    // Column DEFAULTs (priority, is_active, created_at, updated_at) are not enforceable by a
    // JSON Schema validator and must be set at insert time in the application layer.
    await db.createCollection('banners', {
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: [
            'title',
            'image_url',
            'target_url',
            'priority',
            'is_active',
            'created_at',
            'updated_at',
          ],
          properties: {
            title: {
              bsonType: 'string',
              maxLength: 255,
              description: 'required string, max 255 chars',
            },
            image_url: {
              bsonType: 'string',
              description: 'required',
            },
            target_url: {
              bsonType: 'string',
              description: 'required',
            },
            priority: {
              bsonType: 'int',
              description: 'defaults to 0 at insert time',
            },
            is_active: {
              bsonType: 'bool',
              description: 'defaults to true at insert time',
            },
            start_date: {
              bsonType: ['date', 'null'],
            },
            end_date: {
              bsonType: ['date', 'null'],
            },
            created_at: {
              bsonType: 'date',
            },
            updated_at: {
              bsonType: 'date',
            },
          },
        },
      },
    });

    await db.collection('banners').createIndexes([
      { key: { priority: -1 }, name: 'idx_banners_priority' },
      { key: { is_active: 1 }, name: 'idx_banners_is_active' },
    ]);
  },

  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async down(db, client) {
    await db.collection('banners').drop();
  },
};
