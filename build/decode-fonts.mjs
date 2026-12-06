/**
 * Декодирование шрифтов перед сборкой.
 *
 * Почему так: git-репозиторий хранит только текст, а шрифты — бинарные файлы.
 * Поэтому в репозитории они лежат как *.woff2.b64 (base64-текст), а этот
 * скрипт превращает их в настоящие *.woff2 прямо во время сборки Netlify.
 * Готовые .woff2 публикуются вместе с сайтом, кешируются на год и отдаются
 * браузеру как обычные файлы шрифтов.
 *
 * Скрипт без зависимостей, только Node. Запускается из корня репозитория:
 *   node build/decode-fonts.mjs
 *
 * Идемпотентен: если .woff2 уже есть, он не трогается.
 * Если декодирование не удалось — процесс падает с ненулевым кодом, сборка
 * не публикуется, и на сайте остаётся предыдущая рабочая версия.
 */

import { readdir, readFile, writeFile, unlink, stat, mkdir } from 'node:fs/promises';
import { dirname, join, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const FONTS_DIR = join(REPO_ROOT, 'site', 'assets', 'fonts');

async function main() {
  let entries;
  try {
    entries = await readdir(FONTS_DIR);
  } catch (err) {
    console.error(`[fonts] каталог не найден: ${FONTS_DIR}`);
    process.exit(1);
  }

  const b64Files = entries.filter((f) => f.endsWith('.woff2.b64'));
  if (!b64Files.length) {
    console.log('[fonts] .woff2.b64 не найдены — нечего декодировать');
    return;
  }

  let decoded = 0;
  let skipped = 0;

  for (const name of b64Files) {
    const b64Path = join(FONTS_DIR, name);
    const outPath = join(FONTS_DIR, name.replace(/\.b64$/, ''));

    try {
      const exists = await stat(outPath);
      if (exists.isFile()) {
        console.log(`[fonts] ${basename(outPath)} уже собран — пропускаю`);
        skipped += 1;
        continue;
      }
    } catch {
      // файла нет — декодируем
    }

    const raw = await readFile(b64Path, 'utf8');
    const clean = raw.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
      throw new Error(`[fonts] ${name}: содержимое не похоже на base64`);
    }
    const bytes = Buffer.from(clean, 'base64');
    if (bytes.length < 1024) {
      throw new Error(`[fonts] ${name}: подозрительно мало данных (${bytes.length} байт)`);
    }
    // проверка сигнатуры woff2: "wOF2"
    if (bytes.subarray(0, 4).toString('latin1') !== 'wOF2') {
      throw new Error(`[fonts] ${name}: сигнатура не wOF2 — декодирование неверное`);
    }

    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, bytes);
    await unlink(b64Path);
    console.log(`[fonts] ${basename(outPath)} — ${Math.round(bytes.length / 1024)} КБ`);
    decoded += 1;
  }

  console.log(`[fonts] готово: декодировано ${decoded}, пропущено ${skipped}`);
}

main().catch((err) => {
  console.error(String(err && err.message ? err.message : err));
  process.exit(1);
});
