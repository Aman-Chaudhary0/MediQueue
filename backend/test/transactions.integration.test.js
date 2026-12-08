import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import test from "node:test";

const replicaSetUri = process.env.TEST_MONGO_REPLICA_URI;

test(
  "isolated MongoDB replica set commits and rolls back multi-document transactions",
  { skip: !replicaSetUri },
  async () => {
    const mongoUrl = new URL(replicaSetUri);
    assert.equal(mongoUrl.protocol, "mongodb:");
    assert.ok(["localhost", "127.0.0.1"].includes(mongoUrl.hostname));
    assert.equal(mongoUrl.pathname, "/mediqueue_transaction_test");

    const runId = randomBytes(8).toString("hex");
    const firstCollectionName = `phase301_tx_first_${runId}`;
    const secondCollectionName = `phase301_tx_second_${runId}`;
    let session;
    let firstCollectionCreated = false;
    let secondCollectionCreated = false;

    try {
      await mongoose.connect(replicaSetUri);
      const hello = await mongoose.connection.db.admin().command({ hello: 1 });
      assert.equal(hello.setName, "rs0");
      assert.equal(hello.isWritablePrimary, true);

      const database = mongoose.connection.db;
      await database.createCollection(firstCollectionName);
      firstCollectionCreated = true;
      await database.createCollection(secondCollectionName);
      secondCollectionCreated = true;
      const firstCollection = database.collection(firstCollectionName);
      const secondCollection = database.collection(secondCollectionName);

      session = await mongoose.startSession();
      await assert.rejects(
        session.withTransaction(async () => {
          await firstCollection.insertOne({ _id: runId, value: "rollback" }, { session });
          await secondCollection.insertOne({ _id: runId, value: "rollback" }, { session });
          throw new Error("forced transaction rollback");
        }),
        /forced transaction rollback/
      );
      assert.equal(await firstCollection.countDocuments({ _id: runId }), 0);
      assert.equal(await secondCollection.countDocuments({ _id: runId }), 0);

      await session.withTransaction(async () => {
        await firstCollection.insertOne({ _id: runId, value: "committed" }, { session });
        await secondCollection.insertOne({ _id: runId, value: "committed" }, { session });
      });
      assert.equal(await firstCollection.countDocuments({ _id: runId }), 1);
      assert.equal(await secondCollection.countDocuments({ _id: runId }), 1);
    } finally {
      if (session) await session.endSession();
      if (mongoose.connection.readyState === 1) {
        const database = mongoose.connection.db;
        if (firstCollectionCreated) await database.dropCollection(firstCollectionName);
        if (secondCollectionCreated) await database.dropCollection(secondCollectionName);
      }
      await mongoose.disconnect();
    }
  }
);
