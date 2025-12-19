/**
 * lib/mongodb.ts
 *
 * Typed Mongoose connection helper for Next.js (TypeScript).
 * - Validates `process.env.MONGODB_URI` at import time.
 * - Caches the connection on `globalThis` to avoid multiple connections
 *   during development and serverless/hot-reload environments.
 * - Exports `connectToDatabase()` which returns a `mongoose.Connection`.
 */

import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  // Fail fast with a clear message if env var is missing
  throw new Error('Please define the MONGODB_URI environment variable inside .env');
}

// Define the shape of the cached object we attach to globalThis
type MongooseCache = {
  conn: mongoose.Connection | null;
  promise: Promise<mongoose.Connection> | null;
};

declare global {
  // Augment the globalThis type to include our cache. Using a short, unique
  // name avoids collisions with other libraries.
  // eslint-disable-next-line no-var
  var __mongoose__: MongooseCache | undefined;
}

// Use an existing cache if present (development hot reloads), otherwise create one.
const cached: MongooseCache = globalThis.__mongoose__ ?? { conn: null, promise: null };
globalThis.__mongoose__ = cached;

/**
 * connectToDatabase
 * Establishes (or returns) a cached Mongoose connection.
 *
 * Returns a `mongoose.Connection` which can be used to define models or run
 * queries. This helper prevents creating multiple connections during
 * Next.js development where modules may be re-evaluated on each change.
 */
export async function connectToDatabase(): Promise<mongoose.Connection> {
  // If an existing connection is available, return it immediately.
  if (cached.conn) {
    return cached.conn;
  }

  // If a connection is in the process of being established, await it.
  if (cached.promise) {
    return cached.promise;
  }

  // Otherwise, create a new connection promise and cache it.
  cached.promise = mongoose.connect(MONGODB_URI).then((mongooseInstance) => {
    cached.conn = mongooseInstance.connection;
    return cached.conn;
  });

  return cached.promise;
}

export default connectToDatabase;
