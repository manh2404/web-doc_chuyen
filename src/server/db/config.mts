import { isIP } from "node:net";
import { z } from "zod";

const databaseName = "story_db";
export const isolatedMongoUri = "mongodb://127.0.0.1:27139/?replicaSet=storyUpgradeLocal";

export function usesIsolatedTestDb() {
  return process.env.DUAWEB_ISOLATED_TEST === "1" && process.env.MONGODB_URI === isolatedMongoUri;
}
const mongoConfigSchema = z.object({
  MONGODB_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/[^\s]+$/u),
  MONGODB_DB: z.literal(databaseName),
  MONGODB_DNS_SERVERS: z.string().default("")
    .transform((value) => value.split(",").map((entry) => entry.trim()).filter(Boolean))
    .pipe(z.array(z.string().refine((value) => isIP(value) !== 0))),
});

export class MongoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MongoConfigError";
  }
}

export function readMongoConfig() {
  const result = mongoConfigSchema.safeParse({
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB: process.env.MONGODB_DB,
    MONGODB_DNS_SERVERS: process.env.MONGODB_DNS_SERVERS,
  });

  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path[0]).join(", ");
    throw new MongoConfigError(
      `Cấu hình ${fields} trong .env.local chưa hợp lệ. MONGODB_DB của ứng dụng là ${databaseName}.`,
    );
  }

  return result.data;
}
