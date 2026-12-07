export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { MongoConfigError, readMongoConfig } = await import("./server/db/config.mts");
  try {
    readMongoConfig();
  } catch (error) {
    if (!(error instanceof MongoConfigError)) throw error;
    console.warn(`[MongoDB] ${error.message}`);
  }
}
