import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const databaseName = process.env.ARTPROFILE_MONGODB_DATABASE || 'artprofile';

export const databaseConfigured = Boolean(uri);
let client;

export function galleryDatabase() {
  client ??= new MongoClient(uri, {
    minPoolSize: 0,
    maxPoolSize: 5,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 8000,
    waitQueueTimeoutMS: 5000,
  });
  return client.db(databaseName);
}
