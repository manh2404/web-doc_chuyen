import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { ensureAccountIndexes } from "../db/indexes.mts";
import { getMongoDb, readMongoTopology } from "../db/mongodb.mts";
import { authCollections, readAuthConfig } from "./config.mts";
import { saveDevelopmentEmail } from "./dev-mail.mts";

async function createAuth() {
  const config = readAuthConfig();
  const db = await getMongoDb();
  await ensureAccountIndexes(db);
  const topology = await readMongoTopology();
  const useTransactions = topology.hasSessions &&
    (topology.topology === "replica set" || topology.topology === "sharded cluster");

  return betterAuth({
    baseURL: config.origin,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.origin],
    database: mongodbAdapter(db, useTransactions ? { client: db.client } : {}),
    user: { modelName: authCollections.user },
    session: { modelName: authCollections.session },
    account: { modelName: authCollections.account },
    verification: { modelName: authCollections.verification },
    advanced: { cookiePrefix: config.AUTH_COOKIE_PREFIX },
    logger: { disabled: true },
    rateLimit: { enabled: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => saveDevelopmentEmail("reset", user.email, url),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: ({ user, url }) => saveDevelopmentEmail("verify", user.email, url),
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth().catch((error: unknown) => {
    auth = undefined;
    throw error;
  });
  return auth;
}
