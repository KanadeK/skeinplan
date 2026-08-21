import { readFile, stat } from 'node:fs/promises';

export const MAX_JSON_BYTES = 1024 * 1024;

export async function readJsonFile(path) {
  const metadata = await stat(path);
  if (metadata.size > MAX_JSON_BYTES) {
    throw new TypeError(`${path} exceeds the 1 MiB limit`);
  }

  const buffer = await readFile(path);
  if (buffer.byteLength > MAX_JSON_BYTES) {
    throw new TypeError(`${path} exceeds the 1 MiB limit`);
  }

  let source;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new TypeError(`${path} is not valid UTF-8`, { cause: error });
    }
    throw error;
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new SyntaxError(`${path} is not valid JSON: ${error.message}`, { cause: error });
    }
    throw error;
  }
}

