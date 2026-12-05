import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchTopicMessages, hashscanTopicUrl, hashscanTxUrl, pollTopic } from "./hcs";

const topicId = "0.0.1234";
const consensusTimestamp = "1720000000.000000001";
const body = {
  v: 1,
  type: "DEPOSIT",
  coalitionId: `0x${"a".repeat(64)}`,
  correlationId: "test",
  actor: "café.pactdemo.eth",
  origin: "real",
  ts: 1720000000000,
  data: { amountTinybar: "9007199254740993", txId: null },
};

function base64(value: unknown): string {
  return btoa(Array.from(new TextEncoder().encode(JSON.stringify(value)), (byte) =>
    String.fromCharCode(byte),
  ).join(""));
}

function row(sequenceNumber: number, message = base64(body), payer?: string) {
  return { sequence_number: sequenceNumber, consensus_timestamp: consensusTimestamp, message, payer_account_id: payer };
}

function page(messages: ReturnType<typeof row>[], next: string | null = null): Response {
  return Response.json({ messages, links: { next } });
}

const mockFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function requestUrl(index: number): URL {
  return new URL(String(mockFetch.mock.calls[index][0]));
}

describe("fetchTopicMessages", () => {
  it("follows links and skips malformed base64 and schema failures", async () => {
    const next = `/api/v1/topics/${topicId}/messages?sequencenumber=gt:7&limit=3&order=asc`;
    mockFetch
      .mockResolvedValueOnce(page([row(5), row(6, "%%%"), row(7, base64({ ...body, v: 2 }))], next))
      .mockResolvedValueOnce(page([row(8)]));
    const { signal } = new AbortController();

    const messages = await fetchTopicMessages(topicId, { afterSequence: 4, limit: 3, signal });

    expect(requestUrl(0).pathname).toMatch(/\/topics\/0\.0\.1234\/messages$/);
    expect(Object.fromEntries(requestUrl(0).searchParams)).toEqual({
      order: "asc",
      limit: "3",
      sequencenumber: "gt:4",
    });
    expect(requestUrl(1).href).toBe(new URL(next, requestUrl(0)).href);
    expect(mockFetch.mock.calls.map(([, options]) => options?.signal)).toEqual([signal, signal]);
    expect(messages.map((message) => message.sequenceNumber)).toEqual([5, 8]);
    expect(messages[0]).toEqual({
      sequenceNumber: 5,
      consensusTimestamp,
      message: { ...body, data: { amountTinybar: 9007199254740993n, txId: null } },
    });
  });

  it("counts invalid rows toward the 10,000-row cap", async () => {
    let offset = 0;
    mockFetch.mockImplementation(async () => {
      const messages = Array.from({ length: 100 }, (_, index) =>
        row(offset + index + 1, index === 0 ? "%%%" : undefined),
      );
      offset += messages.length;
      return page(messages, `?sequencenumber=gt:${offset}`);
    });

    const messages = await fetchTopicMessages(topicId);

    expect(requestUrl(0).searchParams.has("sequencenumber")).toBe(false);
    expect(messages).toHaveLength(9900);
    expect(messages.at(-1)?.sequenceNumber).toBe(10_000);
    expect(mockFetch).toHaveBeenCalledTimes(100);
  });

  it("drops messages not paid for by the trusted payer", async () => {
    mockFetch.mockResolvedValueOnce(
      page([row(5, undefined, "0.0.1"), row(6, undefined, "0.0.666"), row(7)]),
    );

    const messages = await fetchTopicMessages(topicId, { payer: "0.0.1" });

    expect(messages.map((message) => message.sequenceNumber)).toEqual([5]);
  });

  it("reports HTTP errors", async () => {
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(fetchTopicMessages(topicId)).rejects.toThrow("HTTP 503");
  });
});

describe("pollTopic", () => {
  it("advances past invalid rows, retries read failures and stops when cancelled", async () => {
    vi.useFakeTimers();
    mockFetch
      .mockResolvedValueOnce(page([row(1), row(2, "%%%")]))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page([row(3, "%%%")]))
      .mockResolvedValueOnce(page([row(4)]));
    const onMessages = vi.fn();
    const stop = pollTopic(topicId, onMessages, 1000);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(3000);

    expect(mockFetch.mock.calls.map((_, i) => requestUrl(i).searchParams.get("sequencenumber")))
      .toEqual(["gt:0", "gt:2", "gt:2", "gt:3"]);
    expect(onMessages.mock.calls.map(([batch]) => batch[0].sequenceNumber)).toEqual([1, 4]);

    stop();
    await vi.advanceTimersByTimeAsync(3000);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("does not overlap requests and suppresses a response after stop", async () => {
    vi.useFakeTimers();
    let finishFetch!: (value: Response) => void;
    mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => {
      finishFetch = resolve;
    }));
    const onMessages = vi.fn();
    const stop = pollTopic(topicId, onMessages);

    await vi.advanceTimersByTimeAsync(6000);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    stop();
    expect(mockFetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    finishFetch(page([row(1)]));
    await vi.advanceTimersByTimeAsync(6000);
    expect(onMessages).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

it("builds HashScan testnet links for topics, native transaction IDs and EVM hashes", () => {
  const txId = "0.0.1234@1720000000.000000001";
  const hash = `0x${"b".repeat(64)}`;
  expect(hashscanTopicUrl(topicId)).toBe(`https://hashscan.io/testnet/topic/${topicId}`);
  expect(hashscanTxUrl(txId)).toBe(`https://hashscan.io/testnet/transaction/${txId}`);
  expect(hashscanTxUrl(hash)).toBe(`https://hashscan.io/testnet/transaction/${hash}`);
});
