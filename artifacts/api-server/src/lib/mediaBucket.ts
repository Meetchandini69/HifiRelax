import { AsyncLocalStorage } from "node:async_hooks";

export interface MediaBucket {
  put(key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
}

export const mediaBucket = new AsyncLocalStorage<MediaBucket>();
