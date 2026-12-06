/**
 * Декодирование шрифтов перед сборкой.
 *
 * Почему так: git-репозиторий хранит только текст, а шрифты — бинарные файлы.
 * Поэтому исходные шрифты лежат в корне репозитория в /fonts-b64 как
 * *.woff2.b64 (base64-текст), а этот скрипт превращает их в настоящие
 * *.woff2 в /site/assets/fonts/ — прямо во время сборки Netlify.
 *
 * Почему base64 лежит ВНЕ publish-директории:
 * publish = "site", поэтому .b64-файлы в site/ попадали бы на сайт.
 * Кроме того, если бы скрипт удалял их после декодирования, кэш сборки
 * Netlify восстанавливал бы каталог уже без .b64 — и следующая сборка
 * осталась бы без шрифтов. Здесь .b64 не удаляются никогда, а .woff2
 * перезаписываются на каждой сборке: шаг идемпотентен и устойчив к кэшу.
 *
 * Скрипт без зависимостей, только Node. Запускается из корня репозитория:
 *   node build/decode-fonts.mjs
 *
 * Если после декодирования не хватает хотя бы одного файла, на который
 * ссылается /site/assets/fonts.css, сборка падает с ненулевым кодом:
 * публиковать сайт со сломанными шрифтами нельзя, на домене останется
 * предыдущая рабочая версия.
 */

import { readdir, readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const B64_DIR = join(REPO_ROOT, 'fonts-b64');
const FONTS_DIR = join(REPO_ROOT, 'site', 'assets', 'fonts');
const CSS_FILE = join(REPO_ROOT, 'site', 'assets', 'fonts.css');

async function main() {
  let entries;
  try {
    entries = await readdir(B64_DIR);
  } catch (err) {
    console.error('[fonts] каталог с исходниками не найден: ' + B64_DIR);
    process.exit(1);
  }

  const b64Files = entries.filter((f) => f.endsWith('.woff2.b64'));
  if (!b64Files.length) {
    console.error('[fonts] .woff2.b64 не найдены в ' + B64_DIR + ' — сборка остановлена');
    process.exit(1);
  }

  await mkdir(FONTS_DIR, { recursive: true });

  let written = 0;
  for (const name of b64Files) {
    const raw = await readFile(join(B64_DIR, name), 'utf8');
    const clean = raw.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
      throw new Error('[fonts] ' + name + ': содержимое не похоже на base64');
    }
    const bytes = Buffer.from(clean, 'base64');
    if (bytes.length < 1024) {
      throw new Error('[fonts] ' + name + ': подозрительно мало данных (' + bytes.length + ' байт)');
    }
    // проверка сигнатуры woff2: "wOF2"
    if (bytes.subarray(0, 4).toString('latin1') !== 'wOF2') {
      throw new Error('[fonts] ' + name + ': сигнатура не wOF2 — декодирование неверное');
    }
    await writeFile(join(FONTS_DIR, name.replace(/\.b64$/, '')), bytes);
    console.log('[fonts] ' + basename(name.replace(/\.b64$/, '')) + ' — ' + Math.round(bytes.length / 1024) + ' КБ');
    written += 1;
  }

  // сверка: каждый файл, на который ссылается fonts.css, должен существовать
  let css = '';
  try {
    css = await readFile(CSS_FILE, 'utf8');
  } catch {
    throw new Error('[fonts] не найден ' + CSS_FILE);
  }
  const referenced = [...css.matchAll(/url\(([^)]+)\)/g)]
    .map((m) => m[1].trim().replace(/^['"]|['"]$/g, '').split('?')[0])
    .filter((u) => u && !u.startsWith('http') && !u.startsWith('data:'));
  const missing = [];
  for (const rel of referenced) {
    const target = join(FONTS_DIR, rel.replace(/^fonts\//, ''));
    try {
      const s = await stat(target);
      if (!s.isFile() || s.size < 1024) missing.push(rel);
    } catch {
      missing.push(rel);
    }
  }
  if (missing.length) {
    throw new Error('[fonts] после сборки отсутствуют файлы: ' + missing.join(', '));
  }

  console.log('[fonts] готово: записано ' + written + ', проверено по fonts.css: ' + referenced.length);
}

main().catch((err) => {
  console.error(String(err && err.message ? err.message : err));
  process.exit(1);
});
