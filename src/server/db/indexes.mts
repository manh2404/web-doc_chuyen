import { MongoServerError, type Db } from "mongodb";
import { authCollections } from "../auth/config.mts";

export const developmentCollection = "genres";

async function ensureIndex(db: Db, collectionName: string, field: string, unique: boolean) {
  const collection = db.collection(collectionName);
  const key = { [field]: 1 } as const;
  const indexes = await collection.listIndexes().toArray().catch((error: unknown) => {
    if (error instanceof MongoServerError && error.code === 26) return [];
    throw error;
  });

  const matching = indexes.some((index) => Object.keys(index.key).length === 1 &&
    index.key[field] === 1 && Boolean(index.unique) === unique && !index.partialFilterExpression &&
    !index.sparse && !index.collation);
  if (matching) return;

  await collection.createIndex(key, {
    name: `${collectionName}_${field}_${unique ? "uidx" : "idx"}`,
    unique,
  });
}

export async function ensureAccountIndexes(db: Db) {
  await Promise.all([
    ensureIndex(db, authCollections.user, "email", true),
    ensureIndex(db, authCollections.session, "token", true),
    ensureIndex(db, authCollections.session, "userId", false),
    ensureIndex(db, authCollections.account, "userId", false),
    ensureIndex(db, authCollections.verification, "identifier", false),
    ensureIndex(db, "profiles", "authUserId", true),
  ]);
}

export async function ensureDevelopmentIndexes(db: Db) {
  await ensureAccountIndexes(db);
  await ensureIndex(db, developmentCollection, "slug", true);
}
