// Carrega dados e configuração no Node (para os scripts).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
export const lerJson = (rel) => JSON.parse(readFileSync(join(raiz, rel), 'utf8'));
