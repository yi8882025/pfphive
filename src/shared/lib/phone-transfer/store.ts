import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  readdir,
  rm,
  open,
  stat,
} from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const TRANSFER_TTL = 10 * 60 * 1000;
export const MAX_TRANSFER_FILES = 10;
export const MAX_TRANSFER_BYTES = 6 * 1024 * 1024;
// Waiting sessions are tiny; stored photos are what can exhaust the host, so the
// shared limit is a byte budget across all sessions rather than a session count.
export const MAX_SPOOL_BYTES = 1536 * 1024 * 1024;
const MAX_SESSIONS = 2000,
  MAX_ACTIVE = 1000,
  MAX_ACTIVE_PER_CREATOR = 5;
const photoName = (index: number) =>
  index === 0 ? 'photo.jpg' : `photo-${index}.jpg`;
type State = 'waiting' | 'ready' | 'received' | 'cancelled';
type Session = {
  id: string;
  reader: string;
  writer: string;
  creator: string;
  expiresAt: number;
  state: State;
  maxFiles?: number;
  total?: number;
  files?: Record<string, string>;
  // Reported by the phone so the computer can show that a transfer is moving.
  connected?: boolean;
  percent?: number;
};
export class TransferError extends Error {
  constructor(
    public code: string,
    public status = 400
  ) {
    super(code);
  }
}
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const matches = (token: string, digest: string) =>
  timingSafeEqual(Buffer.from(hash(token)), Buffer.from(digest));

/** Short-lived, private spool for the existing single-host Node deployment.
 * All workers must share this directory. Never use a public/static directory.
 * Serverless deployments must use a shared store instead; fail closed there.
 */
export class PhoneTransferStore {
  constructor(
    readonly root: string,
    private now = () => Date.now(),
    private maxSpoolBytes = MAX_SPOOL_BYTES
  ) {}
  private dir(id: string) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new TransferError('expired', 410);
    return join(this.root, id);
  }
  private async lock<T>(id: string, action: () => Promise<T>): Promise<T> {
    if (id !== 'create') this.dir(id);
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const name = join(this.root, `${id}.lock`);
    let handle;
    for (let i = 0; i < 30; i++) {
      try {
        handle = await open(name, 'wx', 0o600);
        break;
      } catch (error: any) {
        if (error.code !== 'EEXIST') throw error;
        const info = await stat(name).catch(() => null);
        if (info && Date.now() - info.mtimeMs > 60_000)
          await rm(name, { force: true });
        await new Promise((r) => setTimeout(r, 10));
      }
    }
    if (!handle) throw new TransferError('busy', 409);
    try {
      return await action();
    } finally {
      await handle.close();
      await rm(name, { force: true });
    }
  }
  private async load(id: string): Promise<Session> {
    let session: Session;
    try {
      session = JSON.parse(
        await readFile(join(this.dir(id), 'session.json'), 'utf8')
      );
    } catch {
      throw new TransferError('expired', 410);
    }
    if (session.expiresAt <= this.now()) {
      await rm(this.dir(id), { recursive: true, force: true });
      throw new TransferError('expired', 410);
    }
    return session;
  }
  private async save(session: Session) {
    const dir = this.dir(session.id);
    await writeFile(join(dir, 'session.tmp'), JSON.stringify(session), {
      mode: 0o600,
    });
    await rename(join(dir, 'session.tmp'), join(dir, 'session.json'));
  }
  async prune() {
    return this.lock('create', () => this.pruneUnlocked());
  }
  private async pruneUnlocked() {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    for (const name of await readdir(this.root)) {
      if (!/^[a-f0-9]{32}$/.test(name)) continue;
      try {
        await this.load(name);
      } catch (e) {
        if (!(e instanceof TransferError)) throw e;
        await rm(this.dir(name), { recursive: true, force: true });
      }
    }
  }
  async create(creator: string, maxFiles = MAX_TRANSFER_FILES) {
    if (
      !Number.isInteger(maxFiles) ||
      maxFiles < 1 ||
      maxFiles > MAX_TRANSFER_FILES
    )
      throw new TransferError('too_many');
    return this.lock('create', async () => {
      await this.pruneUnlocked();
      const names = (await readdir(this.root)).filter((n) =>
        /^[a-f0-9]{32}$/.test(n)
      );
      let active = 0,
        own = 0;
      for (const id of names) {
        const s = await this.load(id).catch(() => null);
        if (s && (s.state === 'waiting' || s.state === 'ready')) {
          active++;
          if (s.creator === hash(creator)) own++;
        }
      }
      if (
        names.length >= MAX_SESSIONS ||
        active >= MAX_ACTIVE ||
        own >= MAX_ACTIVE_PER_CREATOR
      )
        throw new TransferError('capacity', 429);
      const id = randomBytes(16).toString('hex'),
        readToken = randomBytes(32).toString('base64url'),
        uploadToken = randomBytes(32).toString('base64url');
      const session: Session = {
        id,
        reader: hash(readToken),
        writer: hash(uploadToken),
        creator: hash(creator),
        expiresAt: this.now() + TRANSFER_TTL,
        state: 'waiting',
        maxFiles,
        files: {},
      };
      await mkdir(this.dir(id), { mode: 0o700 });
      await this.save(session);
      return { id, readToken, uploadToken, expiresAt: session.expiresAt };
    });
  }
  async authorize(id: string, token: string, role?: 'reader' | 'writer') {
    const session = await this.load(id);
    if (!token || token.length > 128)
      throw new TransferError('invalid_token', 403);
    const reader = matches(token, session.reader),
      writer = matches(token, session.writer);
    if (
      role === 'reader'
        ? !reader
        : role === 'writer'
          ? !writer
          : !reader && !writer
    )
      throw new TransferError('invalid_token', 403);
    if (session.state === 'cancelled') throw new TransferError('expired', 410);
    return session;
  }
  async status(id: string, token: string) {
    const s = await this.authorize(id, token);
    return {
      state: s.state,
      expiresAt: s.expiresAt,
      // Clients count down from this, so a wrong device clock cannot expire a code.
      expiresIn: Math.max(0, s.expiresAt - this.now()),
      maxFiles: s.maxFiles || MAX_TRANSFER_FILES,
      total: s.total || 1,
      uploaded: Object.keys(s.files || {}).length,
      connected: !!s.connected,
      percent: s.state === 'waiting' ? s.percent || 0 : 100,
    };
  }
  /** The phone reports that it opened the code and how far its upload is. */
  async report(id: string, token: string, percent: number) {
    if (!Number.isFinite(percent)) throw new TransferError('upload_invalid');
    return this.lock(id, async () => {
      const s = await this.authorize(id, token, 'writer');
      if (s.state !== 'waiting') return;
      const next = Math.max(0, Math.min(99, Math.round(percent)));
      if (s.connected && s.percent === next) return;
      s.connected = true;
      s.percent = next;
      await this.save(s);
    });
  }
  async upload(id: string, token: string, body: Buffer, index = 0, total = 1) {
    if (!body.length || body.length > MAX_TRANSFER_BYTES)
      throw new TransferError('upload_size', 413);
    if (
      !Number.isInteger(total) ||
      total < 1 ||
      total > MAX_TRANSFER_FILES ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= total
    )
      throw new TransferError('too_many');
    return this.lock(id, async () => {
      const s = await this.authorize(id, token, 'writer');
      if (total > (s.maxFiles || MAX_TRANSFER_FILES))
        throw new TransferError('too_many');
      if (s.total && s.total !== total)
        throw new TransferError('batch_mismatch', 409);
      const digest = createHash('sha256').update(body).digest('hex');
      // A network retry of the same slot is safe; a different photo cannot replace it.
      if (s.files?.[index] === digest) return;
      if (s.state !== 'waiting' || s.files?.[index])
        throw new TransferError('already_sent', 409);
      if ((await this.spoolBytes()) + body.length > this.maxSpoolBytes)
        throw new TransferError('capacity', 507);
      const filename = photoName(index);
      await writeFile(join(this.dir(id), filename), body, { mode: 0o600 });
      s.total = total;
      s.files = { ...s.files, [index]: digest };
      s.state = Object.keys(s.files).length === total ? 'ready' : 'waiting';
      await this.save(s);
    });
  }
  async download(id: string, token: string, index = 0) {
    return this.lock(id, async () => {
      const s = await this.authorize(id, token, 'reader');
      if (s.state !== 'ready') throw new TransferError('not_ready', 409);
      if (!Number.isInteger(index) || index < 0 || index >= (s.total || 1))
        throw new TransferError('upload_invalid');
      return readFile(join(this.dir(id), photoName(index)));
    });
  }
  async finish(id: string, token: string, cancel = false) {
    return this.lock(id, async () => {
      const s = await this.authorize(id, token, 'reader');
      if (!cancel && s.state !== 'ready' && s.state !== 'received')
        throw new TransferError('not_ready', 409);
      s.state = cancel ? 'cancelled' : 'received';
      await this.save(s);
      await this.removePhotos(s);
    });
  }
  /** Lets the phone start an unfinished batch again after a photo is rejected. */
  async reset(id: string, token: string) {
    return this.lock(id, async () => {
      const s = await this.authorize(id, token, 'writer');
      if (s.state !== 'waiting') throw new TransferError('already_sent', 409);
      await this.removePhotos(s);
      s.files = {};
      s.percent = 0;
      delete s.total;
      await this.save(s);
    });
  }
  private async removePhotos(s: Session) {
    await Promise.all(
      Array.from({ length: s.total || MAX_TRANSFER_FILES }, (_, index) =>
        rm(join(this.dir(s.id), photoName(index)), { force: true })
      )
    );
  }
  private async spoolBytes() {
    let total = 0;
    for (const name of await readdir(this.root).catch(() => [])) {
      if (!/^[a-f0-9]{32}$/.test(name)) continue;
      for (const file of await readdir(join(this.root, name)).catch(() => []))
        if (/^photo(-\d+)?\.jpg$/.test(file))
          total +=
            (await stat(join(this.root, name, file)).catch(() => null))?.size ||
            0;
    }
    return total;
  }
}
let store: PhoneTransferStore | undefined;
export function getPhoneTransferStore() {
  if (process.env.VERCEL) throw new TransferError('unavailable', 503);
  if (!store) {
    store = new PhoneTransferStore(
      process.env.PHONE_TRANSFER_DIR ||
        join(tmpdir(), 'ghost-phone-transfer-v1'),
      undefined,
      Number(process.env.PHONE_TRANSFER_MAX_BYTES) || MAX_SPOOL_BYTES
    );
    // A running Node host removes abandoned images shortly after expiry; reads
    // reject immediately at expiry. Pruning also runs on the next creation.
    const timer = setInterval(() => {
      void store?.prune().catch(() => {});
    }, 60_000);
    timer.unref();
  }
  return store;
}
