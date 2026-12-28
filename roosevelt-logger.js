const tty = require('tty')
const util = require('util')
const defaults = require('./defaults.json')

// matches a string that is a single emoji: a flag, a keycap, or a pictograph along with any modifiers and pictographs joined to it
const emojiRegex = /^(?:\p{RI}{2}|[\d#*]\uFE0F?\u20E3|[\p{ExtPict}\p{EMod}](?:[\p{EMod}\uFE0F\u{E0020}-\u{E007F}]|\u200D\p{ExtPict})*)$/u

class Logger {
  // create a logger instance
  constructor (params) {
    const globals = params?.params || {}
    checkForTypos('param', Object.keys(params || {}), Object.keys(defaults))
    checkForTypos('param', Object.keys(globals), Object.keys(defaults.params))

    let enablePrefix = typeof globals.enablePrefix === 'boolean' ? globals.enablePrefix : defaults.params.enablePrefix

    // disable prefixes in windows by default, see https://github.com/rooseveltframework/roosevelt-logger/issues/34
    if (process.platform === 'win32') {
      enablePrefix = false
    }

    // toggle prefixes based on env
    const prefixEnv = process.env.ROOSEVELT_LOGGER_ENABLE_PREFIX
    if (prefixEnv === 'true' || prefixEnv === 'false') {
      enablePrefix = prefixEnv === 'true'
    }

    // ignore any entry in the disable param that isn't a string
    const disable = (Array.isArray(globals.disable) ? globals.disable : defaults.params.disable).filter(env => typeof env === 'string')

    // sanitized configuration
    this.params = { methods: {}, params: { enablePrefix, disable } }

    // suppress all logs if any entry in the disable param is the value of NODE_ENV or an environment variable set to "true"
    this.silent = disable.some(env => process.env.NODE_ENV === env || process.env[env] === 'true')

    // add the default log methods and the configured ones
    for (const [name, config] of Object.entries({ ...defaults.methods, ...params?.methods })) {
      this._addLogMethod(name, config)
    }

    // map logger.log to logger.info
    this.log = this.info
  }

  // sanitize a log method's config and add the method to this logger
  _addLogMethod (name, config) {
    if (!name || typeof name !== 'string') {
      console.error('❌ ', `Method name: ${String(name)} invalid. Must be type string.`)
      return
    }
    if (reservedNames.has(name)) {
      console.error('❌ ', `Method name: ${name} invalid. It is reserved by roosevelt-logger.`)
      return
    }

    // a boolean enables or disables the method
    if (typeof config === 'boolean') {
      config = { enable: config }
    }

    // any other config that isn't an object is ignored
    if (typeof config !== 'object' || config === null) {
      if (!defaults.methods[name]) {
        return
      }
      config = {}
    }

    const types = ['info', 'warn', 'error']
    checkForTypos(`${name} param`, Object.keys(config), Object.keys(defaults.methods.info))
    checkForTypos(`${name} type`, [config.type], types)

    // a default method falls back to its own defaults, a custom method falls back to info
    const fallback = defaults.methods[name] || defaults.methods.info
    const type = types.includes(config.type) ? config.type : fallback.type
    const enable = typeof config.enable === 'boolean' ? config.enable : fallback.enable

    // the info, warn, and error defaults double as the defaults for each log type
    let { prefix, color } = defaults.methods[type]

    // a non-empty string sets the prefix, and any falsy value except undefined disables it
    if (config.prefix && typeof config.prefix === 'string') {
      prefix = config.prefix
    } else if (!config.prefix && config.prefix !== undefined) {
      prefix = false
    }

    // a supported color or list of them sets the color and false disables it
    if (config.color === false) {
      color = false
    } else if (config.color !== undefined) {
      try {
        util.styleText(config.color, '', { validateStream: false })

        // copy a list so it isn't shared with the caller
        color = Array.isArray(config.color) ? [...config.color] : config.color
      } catch {
        checkForTypos(`${name} color`, [config.color].flat(), Object.getOwnPropertyNames(util.inspect.colors))
      }
    }

    this.params.methods[name] = { type, enable, prefix, color }
    this[name] = (...args) => this._createLog(name, args)
  }

  // write a log to the appropriate stream
  //
  // roosevelt's tests capture logs by patching this method, so every log needs to go through it
  _createLog (name, args) {
    const { type, enable, prefix, color } = this.params.methods[name]

    // skip the log if logging is off entirely or this method is disabled
    if (this.silent || !enable) {
      return
    }

    // a first arg that is an emoji or the method's own prefix replaces the configured prefix, or is the whole message if it is the only arg
    let lead = prefix
    const first = typeof args[0] === 'string' ? args[0].trim() : ''
    if (first && (first === (prefix || '').trim() || emojiRegex.test(first))) {
      lead = args.length > 1 && first
      args = args.length > 1 ? args.slice(1) : [first]
    }

    // separate the prefix from the message with two spaces and args from each other with one
    let text = [this.params.params.enablePrefix && lead, args.map(stringify).join(' ')].filter(Boolean).join('  ')

    // warnings and errors go to stderr, everything else goes to stdout
    const stream = type === 'info' ? process.stdout : process.stderr

    // remove any colors already in the text if the stream can't render them
    //
    // FORCE_COLOR makes any stream count as a terminal, and hasColors checks that the terminal supports colors
    if (process.env.NO_COLOR || !(stream.isTTY || process.env.FORCE_COLOR) || !tty.WriteStream.prototype.hasColors()) {
      text = util.stripVTControlCharacters(text)
    } else if (color) {
      text = util.styleText(color, text, { validateStream: false })
    }

    stream.write(text + '\n')
  }

  // disable logging to console
  disableLogging () {
    this.silent = true
  }

  // enable logging to console
  enableLogging () {
    this.silent = false
  }

  // disable logging prefix
  disablePrefix () {
    this.params.params.enablePrefix = false
  }

  // enable logging prefix
  enablePrefix () {
    this.params.params.enablePrefix = true
  }

  // create a new logger method
  createLogMethod (params) {
    this._addLogMethod(params?.name, params)
  }

  // put text in a color of its own, to use as a log or as part of one, or return it as is if the color isn't supported
  style (color, text) {
    text = stringify(text)
    try {
      return util.styleText(color, text, { validateStream: false })
    } catch {
      return text
    }
  }
}

// names a logger method can't use because they would overwrite the logger's own properties and methods
const reservedNames = new Set([
  'params',
  'silent',
  'log',
  ...Object.getOwnPropertyNames(Logger.prototype),
  ...Object.getOwnPropertyNames(Object.prototype)
])

// stringify a single log argument
function stringify (arg) {
  return typeof arg === 'string' ? arg : util.inspect(arg, false, null, false)
}

// print an error for each value that isn't supported but is close enough to a supported one to be a typo of it
function checkForTypos (label, values, supported) {
  for (const value of values) {
    if (typeof value !== 'string' || supported.includes(value)) {
      continue
    }

    // allow more typos in longer values
    let limit = Math.max(2, Math.ceil(value.length / 3))
    let closest

    for (const candidate of supported) {
      // row[i] is the levenshtein distance between the letters of the value so far and the first i letters of the candidate
      let row = Array.from({ length: candidate.length + 1 }, (_, i) => i)
      for (const letter of value.toLowerCase()) {
        const nextRow = [row[0] + 1]
        for (let i = 1; i <= candidate.length; i++) {
          nextRow[i] = Math.min(row[i] + 1, nextRow[i - 1] + 1, row[i - 1] + (letter === candidate[i - 1].toLowerCase() ? 0 : 1))
        }
        row = nextRow
      }

      if (row.at(-1) <= limit) {
        closest = candidate
        limit = row.at(-1) - 1
      }
    }

    if (closest) {
      console.error('❌ ', `Unsupported ${label}: ${value}. Did you mean: ${closest}?`)
    }
  }
}

module.exports = Logger
