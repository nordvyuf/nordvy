// Tar bort förra bygget i public/kund/gamlamejeriet/ (filer/ och sidornas HTML) men aldrig bilder/.
import { rmSync, readdirSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../../public/kund/gamlamejeriet/', import.meta.url));
if (existsSync(root)) {
  for (const name of readdirSync(root)) {
    if (name === 'bilder') continue;
    rmSync(path.join(root, name), { recursive: true, force: true });
  }
}
