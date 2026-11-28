const util = require('util')
const defaults = require('./defaults.json')

// matches a string that is nothing but a single emoji, e.g. the first arg of logger.log('🍕', 'Pizza Emoji')
//
// RGI_Emoji covers multi-codepoint emoji like 👍🏽 and 🇺🇸, while Extended_Pictographic covers the single codepoints that RGI_Emoji skips unless they carry a variation selector, like 🗄 and ©.
//
// built with the RegExp constructor because the linter can't yet parse the `v` flag that RGI_Emoji requires.
// eslint-disable-next-line prefer-regex-literals
const emojiRegex = new RegExp('^(?:\\p{RGI_Emoji}|\\p{Extended_Pictographic})$', 'v')

// util.inspect.colors enumerates every format name util.styleText will accept
const validColors = new Set(Object.keys(util.inspect.colors))

class Logger {
  // create a logger instance
  constructor (params) {
    // ensure params is an object
    params = params || {}

    // bind parameters
    this.params = setParams(params)
    const globals = this.params.params

    // when true all logging is suppressed
    this.silent = false

    // iterate over global disable array
    for (const env of globals.disable) {
      // if the arg is set to true/"true" in process.env or it's the env in process.env.NODE_ENV, suppress all logs
      if (process.env.NODE_ENV === env || process.env[env] === 'true') {
        this.silent = true
      }
    }

    // iterate over methods and bind each one to this class
    for (const name in this.params.methods) {
      this._bindLogMethod(name)
    }

    // create log function to map to logger.info
    this.log = this.info
  }

  // expose a configured logger method on this instance
  _bindLogMethod (name) {
    this[name] = function (...args) {
      this._createLog(name, args)
    }
  }

  // parse log configuration and write the log entry to the appropriate stream
  _createLog (name, args) {
    const { enable, type, prefix, color } = this.params.methods[name]

    // skip the log if logging is off entirely or this method is disabled
    if (this.silent || !enable) {
      return
    }

    // warnings and errors go to stderr, everything else to stdout
    const stream = type === 'info' ? process.stdout : process.stderr

    // parse the log arguments and write them out
    const message = argumentsToString(args, this.params.params.enablePrefix, prefix)
    stream.write(colorize(message, color, stream) + '\n')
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
    const name = params?.name

    // validate that the method name is a usable string
    if (!validateMethodName(name)) {
      return
    }

    // validate and sanitize config, then bind the new logger type to the logger config
    this.params.methods[name] = validateLoggerMethod(name, params)

    // create a function for the new logger
    this._bindLogMethod(name)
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

// check that a logger method name is a non-empty string that doesn't collide with the logger's own members, and print an error if it isn't
function validateMethodName (name) {
  if (!name || typeof name !== 'string') {
    console.error('❌ ', `Method name: ${String(name)} invalid. Must be type string.`)
    return false
  }
  if (reservedNames.has(name)) {
    console.error('❌ ', `Method name: ${name} invalid. It is reserved by roosevelt-logger.`)
    return false
  }
  return true
}

// stringify a single log argument
function stringify (arg) {
  return typeof arg === 'string' ? arg : util.inspect(arg, false, null, false)
}

// takes in an input of arguments which are parsed, concatenated, and returned back as a string
function argumentsToString (args, enablePrefix, prefix) {
  let lead = prefix
  let body = args

  // a first arg that is the method's own prefix or an emoji replaces the configured prefix
  const first = typeof args[0] === 'string' ? args[0].trim() : ''
  if (first !== '' && (first === (prefix || '').trim() || emojiRegex.test(first))) {
    lead = first
    body = args.slice(1)

    // when prefixes are off and nothing follows it, keep it as the message
    if (!enablePrefix && body.length === 0) {
      body = [first]
    }
  }

  const message = body.map(stringify).join(' ')

  if (!enablePrefix || !lead) {
    return message
  }
  return message === '' ? lead : lead + '  ' + message
}

// apply a color to a log entry, but only when the target stream can render it
function colorize (text, color, stream) {
  // no color was configured for this log type
  if (color === false) {
    return text
  }

  // skip color when the stream can't render it, since util.styleText's validateStream option is missing from some Node 22 releases
  if (process.env.NO_COLOR || process.env.FORCE_COLOR === '0') {
    return text
  }
  if (!stream.isTTY && !process.env.FORCE_COLOR) {
    return text
  }

  return util.styleText(color, text)
}

// generate params object based on params in logger constructor and defaults
function setParams (params) {
  // sanitized configuration to output
  const newParams = {
    methods: {},
    params: {}
  }

  const globals = params.params || {}
  const methods = params.methods || {}

  // sanitize enablePrefix param
  if (Object.hasOwn(globals, 'enablePrefix')) {
    newParams.params.enablePrefix = typeof globals.enablePrefix === 'boolean' ? globals.enablePrefix : defaults.params.enablePrefix
  } else {
    newParams.params.enablePrefix = defaults.params.enablePrefix
  }

  // disable prefixes in windows by default, see https://github.com/rooseveltframework/roosevelt-logger/issues/34
  if (process.platform === 'win32') {
    newParams.params.enablePrefix = false
  }

  // toggle prefix based on env
  if (process.env.ROOSEVELT_LOGGER_ENABLE_PREFIX === 'true') {
    newParams.params.enablePrefix = true
  } else if (process.env.ROOSEVELT_LOGGER_ENABLE_PREFIX === 'false') {
    newParams.params.enablePrefix = false
  }

  // sanitize disable param and copy it so it isn't shared with the caller or the defaults
  newParams.params.disable = [...(Array.isArray(globals.disable) ? globals.disable : defaults.params.disable)]

  // loop through and validate configured methods
  for (const key of Object.keys(methods)) {
    // skip names that would overwrite the logger's own members
    if (!validateMethodName(key)) {
      continue
    }

    const sanitizedConfig = validateLoggerMethod(key, methods[key])

    // skip configs that are neither an object nor a boolean
    if (sanitizedConfig) {
      newParams.methods[key] = sanitizedConfig
    }
  }

  // loop defaults to make sure the newParams contains all default log types
  for (const key in defaults.methods) {
    if (newParams.methods[key] === undefined) {
      // copy the default so each logger has its own config
      newParams.methods[key] = { ...defaults.methods[key] }
    }
  }

  return newParams
}

// sanitize logger method configuration and return it
function validateLoggerMethod (method, params) {
  // a default method falls back to its own defaults, a custom method falls back to info
  const fallback = defaults.methods[method] || { type: 'info', enable: true }

  if (typeof params === 'object' && params !== null) {
    const { type, enable, prefix, color } = params
    const sanitizedConfig = {}

    sanitizedConfig.type = validateType(type) ? type : fallback.type
    sanitizedConfig.enable = validateEnable(enable) ? enable : fallback.enable
    sanitizedConfig.prefix = sanitizePrefix(prefix, sanitizedConfig.type)
    sanitizedConfig.color = sanitizeColor(color, sanitizedConfig.type)

    return sanitizedConfig
  }

  if (typeof params === 'boolean') {
    const sanitizedConfig = {}

    sanitizedConfig.type = fallback.type
    sanitizedConfig.enable = params
    sanitizedConfig.prefix = sanitizePrefix(fallback.prefix, sanitizedConfig.type)
    sanitizedConfig.color = sanitizeColor(fallback.color, sanitizedConfig.type)

    return sanitizedConfig
  }

  // the config is neither an object nor a boolean, so there is nothing to sanitize
  return undefined
}

// check the 'type' property is defined and a valid option
function validateType (type) {
  return type !== undefined && ['info', 'warn', 'error'].includes(type)
}

// check the 'enable' property is defined and a boolean
function validateEnable (enableBool) {
  return enableBool !== undefined && typeof enableBool === 'boolean'
}

// sanitize the 'prefix' property: a non-empty string is used as is, any other falsy value (false, null, '') disables the prefix, and anything else (undefined, true, a number) falls back to the default prefix for the log type
function sanitizePrefix (prefix, type) {
  if (typeof prefix === 'string' && prefix !== '') {
    return prefix
  }
  if (prefix !== undefined && !prefix) {
    return false
  }
  // the info, warn, and error defaults double as the defaults for each log type
  return defaults.methods[type].prefix
}

// check the 'color' property is a supported color name or false and set to a default if not
function sanitizeColor (color, type) {
  if (color === false || (typeof color === 'string' && validColors.has(color))) {
    return color
  }
  // the info, warn, and error defaults double as the defaults for each log type
  return defaults.methods[type].color
}

module.exports = Logger
