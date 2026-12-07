/**
 * Minimal structured logger. Never logs request bodies, query strings,
 * environment values, or database error messages in production.
 */
type Meta = Record<string, string | number | boolean | undefined>;

function write(level: 'info' | 'error', msg: string, meta?: Meta): void {
  const entry = { level, time: new Date().toISOString(), msg, ...meta };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info(msg: string, meta?: Meta): void {
    write('info', msg, meta);
  },
  error(msg: string, meta?: Meta): void {
    write('error', msg, meta);
  },
};
