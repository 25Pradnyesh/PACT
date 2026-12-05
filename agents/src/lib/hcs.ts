import { TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import { encodeHcsMessage, hcsMessageSchema, type HcsMessageWire } from "@pact/core";
import { need } from "./env.js";
import { operatorClient } from "./hedera.js";

/** Publishes schema-validated evidence messages to the PACT topic. One client per run. */
export class EvidenceLog {
  private client = operatorClient();
  readonly topicId = need("HCS_TOPIC_ID");

  async publish(msg: Omit<HcsMessageWire, "v" | "ts"> & { ts?: number }): Promise<number> {
    const full = { v: 1, ts: Date.now(), ...msg } as HcsMessageWire;
    hcsMessageSchema.parse(full); // never publish an invalid message
    const body = encodeHcsMessage(full);
    if (Buffer.byteLength(body) > 1024) throw new Error(`HCS message too large (${Buffer.byteLength(body)}B): ${full.type}`);
    const receipt = await (await new TopicMessageSubmitTransaction().setTopicId(this.topicId).setMessage(body).execute(this.client)).getReceipt(this.client);
    const seq = Number(receipt.topicSequenceNumber?.toString() ?? 0);
    console.log(`  📝 HCS #${seq} ${full.type} (${full.actor})`);
    return seq;
  }

  close() {
    this.client.close();
  }
}
