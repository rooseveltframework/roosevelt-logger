const assert = require('assert')
const { describe, it, before, after, mock } = require('node:test')
const { spawnSync } = require('child_process')
const path = require('path')
const util = require('util')
const Logger = require('../../roosevelt-logger')

describe('roosevelt-logger', function () {
  const platformDescriptor = Object.getOwnPropertyDescriptor(process, 'platform')
  const env = process.env
  before(function () {
    // spoof the platform so windows prefix behavior doesn't affect the tests, see https://github.com/rooseveltframework/roosevelt-logger/issues/34
    Object.defineProperty(process, 'platform', {
      value: 'linux'
    })

    // turn colors off because node turns them on for tests it runs in a terminal
    process.env = { ...env, FORCE_COLOR: '0' }
  })
  after(function () {
    Object.defineProperty(process, 'platform', platformDescriptor)
    process.env = env
  })

  // parameters to pass to the logger
  const configs = {
    methods: {
      info: 'badparam',
      warn: true,
      verbose: {
        type: 'info',
        enable: true,
        prefix: false,
        color: false
      },
      error: {
        type: undefined,
        enable: undefined,
        prefix: undefined,
        color: undefined
      },
      custom1: true,
      custom2: {
        type: 'info',
        prefix: true,
        color: false
      },
      custom3: {
        enable: true
      },
      custom4: {
        enable: true,
        type: 'error'
      },
      custom5: {
        enable: false
      },
      custom6: {
        type: 'warn'
      },
      custom7: {
        type: 'info',
        prefix: '🍕',
        enable: true,
        color: false
      },
      custom8: false,
      custom9: 'badvalue',
      custom10: {
        type: 'info',
        enable: true,
        prefix: '🍪'
      }
    },
    params: {
      enablePrefix: 'default',
      disable: null
    }
  }

  // run fn and return everything it wrote to stdout and stderr, with only the given environment variables set if there are any
  const capture = function (fn, env = process.env) {
    const logs = []
    const errors = []
    const stdout = mock.method(process.stdout, 'write', string => { logs.push(string) })
    const stderr = mock.method(process.stderr, 'write', string => { errors.push(string) })
    const oldEnv = process.env
    process.env = env
    try {
      fn()
    } finally {
      process.env = oldEnv
      stdout.mock.restore()
      stderr.mock.restore()
    }
    return { logs, errors }
  }

  // run a script in a child process and return everything it wrote to stdout and stderr
  const runScript = function (script, env) {
    const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(__dirname, '../util/', script)], { env, encoding: 'utf8' })
    assert.strictEqual(status, 0, stderr)
    return { stdout, stderr }
  }

  it('should initialize a logger and test many different logs', function () {
    const logger = new Logger(configs)

    const { logs, errors } = capture(() => {
      // standard logs
      logger.log('First Test')
      logger.log('🍕', 'Pizza Emoji')
      logger.verbose('Verbose log')
      logger.custom1('Should be of type info')
      logger.custom2('Single object key type param')
      logger.custom3('Single object key enabled param')
      logger.log({ this: 'is an object' })
      logger.log('🍕', { this: 'is an object' })
      logger.custom7({ this: 'is an object' })
      logger.custom10('🍪 ', 'This log doubles down on the prefix')

      // error logs
      logger.error('This should have an emoji prefix')
      logger.warn('This should also have an emoji prefix')
      logger.error('❤️', 'This should not add a prefix because one is already there')

      // disabled logs
      logger.custom5('Should not have an output 1')
    })

    // standard log assertions
    assert.strictEqual(logs[0].includes('First Test'), true, 'The logger failed to output "First Test"')
    assert.strictEqual(logs[1].includes('🍕  Pizza Emoji'), true, 'The logger failed to output a prefixed pizza emoji')
    assert.strictEqual(logs[2].includes('Verbose log'), true, 'The logger did not output a verbose log')
    assert.strictEqual(logs[3].includes('Should be of type info'), true, 'The logger did not output a custom log')
    assert.strictEqual(logs[4].includes('Single object key type param'), true, 'The logger did not output a custom log')
    assert.strictEqual(logs[5].includes('Single object key enabled param'), true, 'The logger did not output a custom log')
    assert.strictEqual(logs[6].includes(util.inspect({ this: 'is an object' }, false, null, false)), true, 'The logger did not output an object')
    assert.strictEqual(logs[7].includes('🍕  ' + util.inspect({ this: 'is an object' }, false, null, false)), true, 'The logger did not output an object with pizza prefix')
    assert.strictEqual(logs[8].includes('🍕  ' + util.inspect({ this: 'is an object' }, false, null, false)), true, 'The custom logger did not output an object with pizza prefix by default')
    assert.strictEqual(logs[9].includes('🍪  This log doubles down on the prefix'), true, 'The logger failed to handle a redundant prefix')

    // error log assertions
    assert.strictEqual(errors[0].includes('❌  This should have an emoji prefix'), true, 'The logger did not automatically add an emoji to the error log')
    assert.strictEqual(errors[1].includes('⚠️   This should also have an emoji prefix'), true, 'The logger did not automatically add an emoji to the error log')
    assert.strictEqual(errors[2].includes('❤️  This should not add a prefix because one is already there'), true, 'The logger added an emoji prefix')

    // disabled log assertions
    assert.strictEqual(logs.length, 10, 'logger.custom5 output a log even though the log type is disabled')
  })

  it('should use the defaults if no logging params are passed in', function () {
    const logger = new Logger()

    const { logs, errors } = capture(() => {
      // standard logs
      logger.log('First Test')
      logger.verbose('Verbose Log')

      // error logs
      logger.error('Error Log')
      logger.warn('Warning Log')
    })

    // standard log assertions
    assert.strictEqual(logs[0].includes('First Test'), true, 'The logger failed to output a log')
    assert.strictEqual(logs.length === 1, true, 'The logger output a verbose log')

    // error log assertions
    assert.strictEqual(errors[0].includes('❌  Error Log'), true, 'The logger did not output an error log')
    assert.strictEqual(errors[1].includes('⚠️   Warning Log'), true, 'The logger did not output a warning log')
  })

  it('should handle empty logs and other data types', function () {
    const logger = new Logger()

    const { logs } = capture(() => {
      logger.log()
      logger.log('')
      logger.log(123)
      logger.log({ key: 'value' })
      logger.log(['array'])
    })

    assert.strictEqual(logs[0], '\n', 'The logger failed to output an empty log')
    assert.strictEqual(logs[1], '\n', 'The logger failed to output an empty string')
    assert.strictEqual(logs[2].includes('123'), true, 'The logger did not output a number')
    assert.strictEqual(logs[3].includes('{ key: \'value\' }'), true, 'The logger did not output an object')
    assert.strictEqual(logs[4].includes(util.inspect(['array'], false, null, false)), true, 'The logger did not output an array')
  })

  it('should remove prefixes when enablePrefix is set to false', function () {
    const logger = new Logger({ ...configs, params: { ...configs.params, enablePrefix: false } })

    const { logs, errors } = capture(() => {
      // standard logs
      logger.verbose('❤️', 'Test Verbose')

      // custom logs
      logger.custom2('❤️', 'Custom2')
      logger.custom10('🍪 ', 'Custom10')

      // error logs
      logger.error('Error Log')
      logger.warn('Warning Log')
      logger.warn('❤️', 'Warning Log')
    })

    // standard log assertions
    assert.strictEqual(logs[0].includes('❤️'), false, 'The logger did not remove the emoji in logger.verbose()')
    assert.strictEqual(logs[1].includes('❤️'), false, 'The logger did not remove the emoji in logger.custom2()')
    assert.strictEqual(logs[2].includes('🍪'), false, 'The logger did not remove the emoji in logger.custom10()')

    // error log assertions
    assert.strictEqual(errors[0].includes('❌'), false, 'The logger did not remove the emoji in logger.error()')
    assert.strictEqual(errors[1].includes('⚠️'), false, 'The logger did not remove the emoji in logger.warn()')
    assert.strictEqual(errors[2].includes('❤️'), false, 'The logger did not remove the emoji in logger.warn()')
  })

  it('should disable logs in production mode if disable is set to [\'production\']', function () {
    const { stdout } = runScript('fork.js', { NODE_ENV: 'production' })

    assert.strictEqual(stdout.includes('Test Log'), false, 'Logs were not disabled in production mode')
  })

  it('should disable logs if disable is set to [\'test2\'] and process.env.test2 = \'true\'', function () {
    const { stdout } = runScript('fork.js', { test2: 'true' })

    assert.strictEqual(stdout.includes('Test Log'), false, 'Logs were not disabled if process.env.test2 = \'true\'')
  })

  it('should disable log prefix if process.env.ROOSEVELT_LOGGER_ENABLE_PREFIX = \'false\'', function () {
    const { stderr } = runScript('fork.js', { ROOSEVELT_LOGGER_ENABLE_PREFIX: 'false' })

    assert.strictEqual(stderr.includes('⚠️'), false, 'Log prefixes were not disabled when process.env.ROOSEVELT_LOGGER_ENABLE_PREFIX = \'false\'')
  })

  it('should ignore entries in disable that are not strings', function () {
    const { logs } = capture(() => new Logger({ params: { disable: [undefined, null] } }).log('Should appear'), {})

    assert.deepStrictEqual(logs, ['Should appear\n'])
  })

  it('should disable logs via logger.disableLogging method and enable logs via logger.enableLogging method', function () {
    const logger = new Logger()

    const { logs } = capture(() => {
      logger.disableLogging()
      logger.log('This log should not be seen')
      logger.enableLogging()
      logger.log('This log should be seen')
    })

    assert.strictEqual(logs.length === 1, true, 'The logger failed to disable logging')
    assert.strictEqual(logs[0].includes('This log should be seen'), true, 'The logger failed to enable logging')
  })

  it('should disable prefix via logger.disablePrefix method and enable prefix via logger.enablePrefix method', function () {
    const logger = new Logger()

    const { errors } = capture(() => {
      logger.disablePrefix()
      logger.warn('This prefix should not be seen')
      logger.enablePrefix()
      logger.warn('This prefix should be seen')
    })

    assert.strictEqual(errors[0].includes('⚠️'), false, 'The logger failed to disable the prefix')
    assert.strictEqual(errors[1].includes('⚠️'), true, 'The logger failed to enable the prefix')
  })

  it('should create a new functional log type via logger.createLogMethod method', function () {
    const logger = new Logger()

    const { logs, errors } = capture(() => {
      // log type with no prefix
      logger.createLogMethod({
        name: 'test',
        type: 'info'
      })
      logger.test('This is a test')

      // log type with a prefix
      logger.createLogMethod({
        name: 'dbError',
        type: 'error',
        prefix: '💥'
      })
      logger.dbError('Our whole stack is in crisis mode!')

      // the same log type with prefixes disabled
      logger.disablePrefix()
      logger.dbError('Our whole stack is in crisis mode!')

      // invalid log type
      logger.createLogMethod({
        type: 'info'
      })
    })

    assert.strictEqual(logs[0].includes('This is a test'), true, 'The logger failed to log with the new log type')
    assert.strictEqual(errors[0].includes('💥  Our whole stack is in crisis mode!'), true, 'The logger failed to prefix a programmatically created log type')
    assert.strictEqual(errors[1].includes('💥'), false, 'The logger failed to remove the prefix of a programmatically created log type')
    assert.strictEqual(errors[2].includes('Must be type string.'), true, 'The logger attempted to create invalid log type')
  })

  it('should support calling log methods without the logger', function () {
    const { log, error } = new Logger()

    const { logs, errors } = capture(() => {
      log('Log')
      error('Error')
    })

    assert.deepStrictEqual({ logs, errors }, { logs: ['Log\n'], errors: ['❌  Error\n'] })
  })

  it('should send every log through _createLog, which roosevelt patches to capture logs in its tests', function () {
    const logger = new Logger({ methods: { custom: true } })
    const createLog = mock.method(Logger.prototype, '_createLog', () => {})
    logger.log('Log')
    logger.error('Error', 1)
    logger.custom('Custom')
    createLog.mock.restore()

    assert.deepStrictEqual(createLog.mock.calls.map(call => call.arguments), [['info', ['Log']], ['error', ['Error', 1]], ['custom', ['Custom']]])
  })

  it('should separate every argument with a single space and not pad the end of the log', function () {
    const logger = new Logger()

    const { logs, errors } = capture(() => {
      logger.log('a', 'b', 3)
      logger.error('Failed to load', 'config.json')
      logger.warn('status:', { a: 1 })
      logger.log('🍕', 'Pizza', 'Emoji')
    })

    assert.strictEqual(logs[0], 'a b 3\n')
    assert.strictEqual(errors[0], '❌  Failed to load config.json\n', 'The first two args of a prefixed log ran together')
    assert.strictEqual(errors[1], '⚠️   status: { a: 1 }\n', 'The first two args of a prefixed log ran together')
    assert.strictEqual(logs[1], '🍕  Pizza Emoji\n')
  })

  it('should print a lone emoji whether or not prefixes are enabled', function () {
    const withPrefix = new Logger()
    const withoutPrefix = new Logger({ params: { enablePrefix: false } })

    const { logs } = capture(() => {
      withPrefix.log('👍')
      withoutPrefix.log('👍')
    })

    assert.strictEqual(logs[0], '👍\n')
    assert.strictEqual(logs[1], '👍\n', 'The logger dropped a lone emoji')
  })

  it('should recognize every kind of emoji as a prefix', function () {
    const logger = new Logger()

    // single codepoint, variation selector, skin tone, flag, keycap, tag sequence, joined sequence, and a joined sequence with no variation selector
    const emojis = ['🗄', '❤️', '👍🏽', '🇺🇸', '1️⃣', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '👨‍👩‍👧‍👦', '🤦🏽\u200D♂']
    const { errors } = capture(() => emojis.forEach(emoji => logger.error(emoji, 'msg')))
    assert.deepStrictEqual(errors, emojis.map(emoji => `${emoji}  msg\n`))

    const others = ['1', '#', '✓', '🍕🍕', '🍕 a']
    const { logs } = capture(() => others.forEach(other => logger.log(other, 'msg')))
    assert.deepStrictEqual(logs, others.map(other => `${other} msg\n`))
  })

  it('should recognize a configured prefix passed as the first arg even if the prefix has surrounding whitespace', function () {
    const logger = new Logger({ methods: { custom: { prefix: 'WARN ' } } })

    const { logs } = capture(() => logger.custom('WARN', 'msg'))

    assert.strictEqual(logs[0], 'WARN  msg\n', 'The logger printed the prefix twice')
  })

  it('should not let changes to one logger\'s config affect other loggers', function () {
    const first = new Logger()
    first.params.methods.warn.enable = false
    first.params.params.disable.push('SOME_ENV')
    const second = new Logger()

    const { errors } = capture(() => second.warn('Should appear'))

    assert.strictEqual(errors.length, 1, 'Disabling warn on one logger disabled it on another')
    assert.deepStrictEqual(second.params.params.disable, [], 'Changing one logger\'s disable list changed another\'s')

    // two loggers made from the same config
    const config = { methods: { error: { color: ['blue'] } } }
    new Logger(config).params.methods.error.color.push('bold')
    assert.deepStrictEqual(new Logger(config).params.methods.error.color, ['blue'], 'Changing one logger\'s list of colors changed another\'s')
  })

  it('should disable a prefix set to any falsy value and default a prefix set to an invalid value', function () {
    const logger = new Logger({
      methods: {
        error: { prefix: null },
        warn: { prefix: '' },
        custom1: { type: 'error', prefix: 0 },
        custom2: { type: 'error', prefix: true }
      }
    })

    assert.strictEqual(logger.params.methods.error.prefix, false)
    assert.strictEqual(logger.params.methods.warn.prefix, false)
    assert.strictEqual(logger.params.methods.custom1.prefix, false)
    assert.strictEqual(logger.params.methods.custom2.prefix, '❌')
  })

  it('should refuse method names that would overwrite the logger\'s own members', function () {
    let logger
    const { logs, errors } = capture(() => {
      logger = new Logger({ methods: { silent: true, params: true, _createLog: true, toString: true } })
      logger.createLogMethod({ name: 'enableLogging' })
      logger.createLogMethod({ name: 'log' })
      logger.log('Should appear')
    })

    assert.strictEqual(errors.length, 6, 'The logger did not report every reserved method name')
    assert.strictEqual(errors.every(error => error.includes('reserved by roosevelt-logger')), true)
    assert.strictEqual(logs[0], 'Should appear\n', 'A reserved method name broke the logger')
    assert.strictEqual(typeof logger.enableLogging, 'function')
    assert.strictEqual(Object.hasOwn(logger.params.methods, 'silent'), false)
  })

  it('should report an error instead of throwing when createLogMethod is called without a config', function () {
    const logger = new Logger()

    const { errors } = capture(() => logger.createLogMethod())

    assert.strictEqual(errors[0].includes('Must be type string.'), true)
  })

  it('should suggest the closest supported value when the config has a typo', function () {
    const { errors } = capture(() => {
      const logger = new Logger({
        method: {},
        params: { disabled: ['production'] },
        methods: {
          warn: { enabled: false },
          custom1: { type: 'warning' },
          custom2: { color: 'yelow' },
          custom3: { color: ['grey', 'Blod'] }
        }
      })
      logger.createLogMethod({ name: 'custom4', colour: 'blue' })
    })

    assert.deepStrictEqual(errors, [
      '❌  Unsupported param: method. Did you mean: methods?\n',
      '❌  Unsupported param: disabled. Did you mean: disable?\n',
      '❌  Unsupported warn param: enabled. Did you mean: enable?\n',
      '❌  Unsupported custom1 type: warning. Did you mean: warn?\n',
      '❌  Unsupported custom2 color: yelow. Did you mean: yellow?\n',
      '❌  Unsupported custom3 color: Blod. Did you mean: bold?\n',
      '❌  Unsupported custom4 param: colour. Did you mean: color?\n'
    ])
  })

  it('should not suggest anything when the config is supported or nothing supported is close to it', function () {
    const { errors } = capture(() => {
      // roosevelt passes its own quieterStartup param along with the logger's
      const logger = new Logger({ ...configs, quieterStartup: true })
      logger.createLogMethod({ name: 'custom', type: 'debug', prefix: 'prefx', color: ['grey', 'orange'], description: 'text' })
    })

    assert.deepStrictEqual(errors, [])
  })

  it('should fall back to the default color when an unsupported color is configured', function () {
    const logger = new Logger({
      methods: {
        custom1: {
          type: 'error',
          color: 'notacolor'
        },
        custom2: {
          type: 'error',
          color: ['blue', 'notacolor']
        }
      }
    })

    // this log would throw if the invalid color made it through to util.styleText
    const { errors } = capture(() => logger.custom1('Invalid color'), { FORCE_COLOR: '1' })

    assert.strictEqual(logger.params.methods.custom1.color, 'red', 'The logger did not fall back to the default color for the log type')
    assert.strictEqual(logger.params.methods.custom2.color, 'red', 'The logger did not fall back to the default color for a list with an unsupported color in it')
    assert.strictEqual(errors[0].includes('Invalid color'), true, 'The logger failed to output a log with an invalid color configured')
  })

  it('should combine the colors in a list', function () {
    const logger = new Logger({ methods: { error: { color: ['blue', 'bold'] } } })
    logger.createLogMethod({ name: 'custom', color: ['green', 'underline'] })

    const { logs, errors } = capture(() => {
      logger.error('Blue and bold')
      logger.custom('Green and underlined')
    }, { FORCE_COLOR: '1' })

    assert.strictEqual(errors[0], '\u001b[34m\u001b[1m❌  Blue and bold\u001b[22m\u001b[39m\n')
    assert.strictEqual(logs[0], '\u001b[32m\u001b[4mGreen and underlined\u001b[24m\u001b[39m\n')
  })

  // util.styleText supports hex colors since node 24.16 and 26.1
  let supportsHex = true
  try {
    util.styleText('#ff8800', '')
  } catch {
    supportsHex = false
  }

  it('should support hex colors', { skip: !supportsHex }, function () {
    const logger = new Logger({ methods: { error: { color: '#ff8800' } } })

    const { errors } = capture(() => logger.error('Orange'), { FORCE_COLOR: '1' })

    assert.strictEqual(errors[0], '\u001b[38;2;255;136;0m❌  Orange\u001b[39m\n')
  })

  it('should style a log or part of one via logger.style method', function () {
    const logger = new Logger()

    const { logs, errors } = capture(() => {
      logger.error(logger.style(['blue', 'bold'], 'Blue and bold'))
      logger.error('Red,', logger.style('blue', 'blue,'), 'and red')
      logger.log('🎧', `Listening on port ${logger.style('bold', 8080)}`)
    }, { FORCE_COLOR: '1' })

    assert.strictEqual(errors[0].includes('\u001b[34m\u001b[1mBlue and bold\u001b[22m\u001b[39m'), true, 'The logger did not style a whole log')
    assert.strictEqual(errors[1].startsWith('\u001b[31m❌  Red, \u001b[34mblue,\u001b['), true, 'The logger did not style part of a log')
    assert.strictEqual(logs[0], '🎧  Listening on port \u001b[1m8080\u001b[22m\n', 'The logger did not style a number')
  })

  it('should return the text without a color when logger.style is given an unsupported one', function () {
    const logger = new Logger()

    assert.strictEqual(logger.style('notacolor', 'Text'), 'Text')
    assert.strictEqual(logger.style(['blue', 'notacolor'], 'Text'), 'Text')
    assert.strictEqual(logger.style(undefined, { this: 'is an object' }), '{ this: \'is an object\' }')
  })

  it('should remove the colors in a log when colors are off', function () {
    const logger = new Logger()

    for (const env of [{}, { FORCE_COLOR: '0' }, { FORCE_COLOR: '1', NO_COLOR: '1' }]) {
      const { logs } = capture(() => logger.log(logger.style('bold', 'Text')), env)
      assert.strictEqual(logs[0], 'Text\n', `The logger did not remove a color with the environment variables ${util.inspect(env)}`)
    }
  })

  it('should only color what is written to a terminal that supports colors', function () {
    const logger = new Logger()
    const streams = [process.stdout, process.stderr]
    const wereTTYs = streams.map(stream => stream.isTTY)

    // write to both streams with just one of them being a terminal
    const captureWithTerminal = function (terminal, TERM) {
      streams.forEach(stream => { stream.isTTY = stream === terminal })
      try {
        return capture(() => {
          logger.log(logger.style('bold', 'Log'))
          logger.error(logger.style('bold', 'Error'))
        }, { TERM })
      } finally {
        streams.forEach((stream, i) => { stream.isTTY = wereTTYs[i] })
      }
    }

    assert.deepStrictEqual(captureWithTerminal(process.stdout, 'xterm'), { logs: ['\u001b[1mLog\u001b[22m\n'], errors: ['❌  Error\n'] })
    assert.deepStrictEqual(captureWithTerminal(process.stderr, 'xterm'), { logs: ['Log\n'], errors: ['\u001b[31m❌  \u001b[1mError\u001b[22m\u001b[39m\n'] })
    assert.deepStrictEqual(captureWithTerminal(process.stderr, 'dumb'), { logs: ['Log\n'], errors: ['❌  Error\n'] })
  })

  it('should skip colors when the output stream is not a TTY', function () {
    const { stderr } = runScript('fork.js', {})

    assert.strictEqual(stderr.includes('\u001b['), false, 'The logger colorized a log written to a piped stream')
  })

  it('should apply colors when process.env.FORCE_COLOR is set', function () {
    const { stderr } = runScript('fork.js', { FORCE_COLOR: '1' })

    // warnings are yellow by default
    assert.strictEqual(stderr.includes('\u001b[33m'), true, 'The logger did not colorize a log when FORCE_COLOR was set')
  })

  it('should skip colors when process.env.NO_COLOR is set', function () {
    const { stderr } = runScript('fork.js', { FORCE_COLOR: '1', NO_COLOR: '1' })

    assert.strictEqual(stderr.includes('\u001b['), false, 'The logger colorized a log when NO_COLOR was set')
  })

  it('should disable log prefix by default in windows and allow override via ROOSEVELT_LOGGER_ENABLE_PREFIX env and logger.enablePrefix method', function () {
    const errors = runScript('windowsFork.js').stderr.split('\n')

    assert.strictEqual(errors[0].includes('⚠️'), false, 'The logger failed to disable prefixes in windows by default')
    assert.strictEqual(errors[1].includes('⚠️'), true, 'The logger failed to enable prefix via enablePrefix()')
    assert.strictEqual(errors[2].includes('⚠️'), true, 'The logger failed to enable prefix via env')
  })
})
