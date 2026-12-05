import { decodeHcsMessage, type HcsMessage } from "@pact/core";

const mirrorBase = (
  process.env.NEXT_PUBLIC_HEDERA_MIRROR_URL || "https://testnet.mirrornode.hedera.com/api/v1"
).replace(/\/+$/, "");
const hashscanBase = "https://hashscan.io/testnet";
// The topic has no submit key, so anyone can post to it: only trust messages the operator paid for.
const operatorId = process.env.NEXT_PUBLIC_HEDERA_OPERATOR_ID || undefined;
// shortcut: reads oldest-first and stops at 10k rows (~100 mirror pages); past that, read newest-first instead.
const maxMessages = 10_000;
const maxPageSize = 100;
const textDecoder = new TextDecoder("utf-8", { fatal: true });

export interface HcsEnvelope {
  sequenceNumber: number;
  consensusTimestamp: string;
  message: HcsMessage;
}

interface FetchTopicOptions {
  afterSequence?: number;
  /** Number of messages requested per Mirror Node page. */
  limit?: number;
  signal?: AbortSignal;
  /** Keep only messages paid for by this account. Defaults to the operator; unset keeps all. */
  payer?: string;
}

interface MirrorPage {
  messages: {
    sequence_number: number;
    consensus_timestamp: string;
    message: string;
    payer_account_id?: string;
  }[];
  links: { next: string | null };
}

function decodeMessage(base64: string): HcsMessage | null {
  try {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return decodeHcsMessage(textDecoder.decode(bytes));
  } catch {
    return null;
  }
}

async function readTopicMessages(topicId: string, opts: FetchTopicOptions) {
  const firstPage = new URL(`${mirrorBase}/topics/${encodeURIComponent(topicId)}/messages`);
  firstPage.searchParams.set("order", "asc");
  const requestedLimit = opts.limit ?? maxPageSize;
  const pageSize = Number.isFinite(requestedLimit)
    ? Math.min(maxPageSize, Math.max(1, Math.floor(requestedLimit)))
    : maxPageSize;
  firstPage.searchParams.set("limit", String(pageSize));
  if (opts.afterSequence !== undefined) {
    firstPage.searchParams.set("sequencenumber", `gt:${opts.afterSequence}`);
  }

  const messages: HcsEnvelope[] = [];
  let invalidCount = 0;
  let lastSequence = opts.afterSequence ?? 0;
  let url: URL | null = firstPage;
  const payer = opts.payer ?? operatorId;

  while (url && messages.length + invalidCount < maxMessages) {
    const response = await fetch(url.href, { signal: opts.signal, cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Mirror Node returned HTTP ${response.status} for topic ${topicId}`);
    }
    const page: MirrorPage = await response.json();
    if (page.messages.length === 0) break;

    for (const row of page.messages) {
      if (messages.length + invalidCount >= maxMessages) break;
      lastSequence = Math.max(lastSequence, row.sequence_number);
      const message = payer && row.payer_account_id !== payer ? null : decodeMessage(row.message);
      if (message) {
        messages.push({
          sequenceNumber: row.sequence_number,
          consensusTimestamp: row.consensus_timestamp,
          message,
        });
      } else {
        invalidCount++;
      }
    }
    url = page.links.next ? new URL(page.links.next, url) : null;
  }

  return { messages, lastSequence };
}

export async function fetchTopicMessages(
  topicId: string,
  opts: FetchTopicOptions = {},
): Promise<HcsEnvelope[]> {
  const { messages } = await readTopicMessages(topicId, opts);
  return messages;
}

export function hashscanTopicUrl(topicId: string): string {
  return `${hashscanBase}/topic/${topicId}`;
}

export function hashscanTxUrl(txId: string): string {
  return `${hashscanBase}/transaction/${txId}`;
}

export function pollTopic(
  topicId: string,
  onMessages: (messages: HcsEnvelope[]) => void,
  intervalMs = 3000,
): () => void {
  const controller = new AbortController();
  let afterSequence = 0;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  async function poll(): Promise<void> {
    try {
      const batch = await readTopicMessages(topicId, { afterSequence, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (batch.messages.length > 0) onMessages(batch.messages);
      afterSequence = batch.lastSequence;
    } catch {
      // Retry from the same sequence on the next poll.
    } finally {
      if (!controller.signal.aborted) timeout = setTimeout(poll, intervalMs);
    }
  }

  void poll();
  return () => {
    controller.abort();
    clearTimeout(timeout);
  };
}
