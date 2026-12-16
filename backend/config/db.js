import mongoose from 'mongoose';

let connectPromise = null;

export function getMongoUri() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not configured.');
  }
  return uri;
}

export function getDbName() {
  return process.env.MONGODB_DB?.trim() || 'metrigo_saas';
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  mongoose.set('strictQuery', true);
  connectPromise = mongoose
    .connect(getMongoUri(), {
      dbName: getDbName(),
      serverSelectionTimeoutMS: 8000,
    })
    .then((m) => m.connection)
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

export async function closeDB() {
  connectPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function checkDatabaseHealth() {
  const conn = await connectDB();
  await conn.db.admin().command({ ping: 1 });
  const [journeyCount, workspaceCount] = await Promise.all([
    conn.db.collection('journeys').countDocuments(),
    conn.db.collection('workspaces').countDocuments(),
  ]);

  return {
    ok: true,
    databaseName: getDbName(),
    journeyCount,
    workspaceCount,
  };
}
