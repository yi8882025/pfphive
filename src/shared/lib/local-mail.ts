import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { localMailEnabled } from './local-mail-enabled';

export { localMailEnabled };

type LocalMail = {
  to: string;
  url: string;
  createdAt: string;
  kind?: 'verify' | 'reset';
};

const directory = () => join(process.cwd(), 'work/mail');

export async function saveLocalMail(to: string, url: string, kind: LocalMail['kind'] = 'verify') {
  if (!localMailEnabled()) throw new Error('local_mail_disabled');
  await mkdir(directory(), { recursive: true });
  await writeFile(
    join(directory(), randomUUID() + '.json'),
    JSON.stringify({ to, url, kind, createdAt: new Date().toISOString() }),
    { mode: 0o600 }
  );
}

export async function readLocalMail(): Promise<LocalMail[]> {
  if (!localMailEnabled()) return [];
  const names = await readdir(directory()).catch(() => []);
  return Promise.all(names.filter((name) => name.endsWith('.json')).map(async (name) =>
    JSON.parse(await readFile(join(directory(), name), 'utf8'))
  ));
}
