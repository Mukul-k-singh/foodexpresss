import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import fs from "node:fs";
import path from "node:path";
fs.mkdirSync(".mongo", { recursive: true });
process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(".mongo/bin");
const mongo = await MongoMemoryReplSet.create({
  instanceOpts: [{ port: 27118, dbPath: path.resolve(".mongo") }],
  replSet: { name: "food", count: 1, storageEngine: "wiredTiger" },
});
console.log(mongo.getUri());
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await mongo.stop({ doCleanup: false });
    process.exit();
  });
