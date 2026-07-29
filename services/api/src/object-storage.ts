import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Local-filesystem fixture for private object storage (immutable source
 * originals). Swappable behind this same interface for a real encrypted
 * bucket in production - see docs/CURRENT_SOURCES.md.
 */
export interface ObjectStorage {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
}

export class LocalObjectStorage implements ObjectStorage {
  constructor(private readonly rootDir: string) {}

  async put(key: string, data: Buffer): Promise<void> {
    const fullPath = path.join(this.rootDir, key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, data);
  }

  async get(key: string): Promise<Buffer> {
    return readFile(path.join(this.rootDir, key));
  }
}

export function createObjectStorage(): ObjectStorage {
  const rootDir = process.env.OBJECT_STORAGE_LOCAL_DIR ?? ".run/object-storage";
  return new LocalObjectStorage(path.resolve(rootDir));
}
