// Logger JSON satu baris per kejadian. Jangan pernah mengirim password, token,
// body request, atau connection string ke sini.
export const LOG_LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 }

function defaultWrite(line, level) {
  (LOG_LEVELS[level] >= LOG_LEVELS.warn ? process.stderr : process.stdout).write(`${line}\n`)
}

export function createLogger({ level = 'info', write = defaultWrite } = {}) {
  const threshold = LOG_LEVELS[level] ?? LOG_LEVELS.info
  const log = (entryLevel) => (message, fields = {}) => {
    if (LOG_LEVELS[entryLevel] < threshold) return
    write(JSON.stringify({ time: new Date().toISOString(), level: entryLevel, message, ...fields }), entryLevel)
  }
  return { debug: log('debug'), info: log('info'), warn: log('warn'), error: log('error') }
}

export const logger = createLogger()
