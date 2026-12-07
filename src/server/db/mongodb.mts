import { setServers } from "node:dns/promises";
import mongoose from "mongoose";
import { readMongoConfig } from "./config.mts";

const mongoState = globalThis as typeof globalThis & {
  mongoConnecting?: ReturnType<typeof mongoose.connect>;
};

const commandOptions = { timeoutMS: 3_000 };

export async function getMongoConnection() {
  const { MONGODB_URI, MONGODB_DB, MONGODB_DNS_SERVERS } = readMongoConfig();

  if (mongoose.connection.readyState !== 1) {
    if (!mongoState.mongoConnecting && MONGODB_URI.startsWith("mongodb+srv://") && MONGODB_DNS_SERVERS.length) {
      setServers(MONGODB_DNS_SERVERS);
    }

    mongoState.mongoConnecting ??= mongoose
      .connect(MONGODB_URI, {
        autoCreate: false,
        autoIndex: false,
        serverSelectionTimeoutMS: 5_000,
      })
      .finally(() => {
        delete mongoState.mongoConnecting;
      });

    await mongoState.mongoConnecting;
  }

  // Reuse the authenticated pool and preserve the URI's default auth database.
  return mongoose.connection.useDb(MONGODB_DB, { useCache: true });
}

export async function getMongoDb() {
  const db = (await getMongoConnection()).db;
  if (!db) throw new Error("MongoDB database handle is unavailable.");
  return db;
}

export async function pingMongoDb() {
  const db = await getMongoDb();
  await db.command({ ping: 1 }, commandOptions);
  return db;
}

export async function readMongoTopology() {
  const db = await pingMongoDb();
  const hello = await db.command({ hello: 1 }, commandOptions);
  const hasSessions = typeof hello.logicalSessionTimeoutMinutes === "number";

  if (hello.msg === "isdbgrid") {
    return { database: db.databaseName, topology: "sharded cluster", hasSessions };
  }

  if (typeof hello.setName === "string") {
    return { database: db.databaseName, topology: "replica set", hasSessions };
  }

  const topology = hello.isreplicaset === true || hello.serviceId
    ? "chưa xác định"
    : "standalone";
  return { database: db.databaseName, topology, hasSessions };
}
