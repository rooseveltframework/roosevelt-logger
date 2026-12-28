## Params

The following params can be passed when creating a new instance of `roosevelt-logger`:

- `methods` *[Object]*: A set of configs that represent logger methods that are available to use. Each config type that maps to a default log type can be set to either a boolean to enable / disable the log or an object:
  - `info` *[Boolean]*: Enable regular logs. Default: `true`.
  - `warn` *[Boolean]*: Enable logging of warnings. Default: `true`.
  - `error` *[Boolean]*: Enable logging of errors. Default: `true`.
  - `verbose` *[Boolean]*: Enable verbose (noisy) logging. Default: `false`.
  - `[custom log name]` *[Object]*: You can also define your own log types and specify what native log type it maps to. The names `params`, `silent`, `log`, the names of the logger's own methods (e.g. `enableLogging` or `createLogMethod`), and the names of built-in object properties (e.g. `toString`) are reserved; a log type with one of these names is skipped and an error is printed.
    - API:
      - `enable` *[Boolean]*: Enable this custom log. Default: `true`.
      - `type` *[String]*: What type of native log this custom log maps to. Default: `info`.
        - Allowed values: `info`, `warn`, or `error`.
      - `prefix`: *[String]*: The string that prefixes any log entry. Set it to a falsy value (e.g. `false`, `null`, or an empty string) to disable the prefix. If not set, it will use the default prefix for the native type selected.
        - Default for warnings: `⚠️`.
        - Default for errors: `❌`.
        - Default for info: none.
      - `color`: *[String]* or *[Array of Strings]*: The color that the text will be set to. Accepts anything supported by Node's [`util.styleText`](https://nodejs.org/api/util.html#utilstyletextformat-text-options), which is to say any key of `util.inspect.colors`, e.g. `red`, `yellow`, `cyan`, `redBright`, `bgBlue`, `bold`, or `underline`, or a hex color, e.g. `#ff8800`, in Node 24.16+ and 26.1+. Use an array to combine them, e.g. `['red', 'bold']`. Set it to `false` to disable color for this log type. If not set, or set to a color that isn't supported, it will use whatever the default color is for the native type selected.

Custom type example:

```json
{
  "dbError": {
    "type": "error",
    "prefix": "🗄",
    "color": ["cyan", "bold"]
  }
}
```

The above example would create a custom log type called `dbError`. It will log errors with a 🗄 prefix and bold cyan text.

Colors are applied only when the output stream is a TTY that reports color support. They are skipped automatically when output is piped or redirected, when `NO_COLOR` is set, and when `FORCE_COLOR` is set to `0`. Setting `FORCE_COLOR` to `1`, `2`, `3`, or `true` applies colors even when output is not a TTY. When colors are skipped, any that are already in the text you log are removed from it too.

- `params`: Configuration that applies to all logger methods:
  - `disable` *[Array of Strings]*: Disable all logging in certain environments. Each entry can be either an environment variable or the value of the `NODE_ENV` environment variable. Default: `[]`.
    - Example usage:
      - `['SILENT_MODE']`: Disables logger when `SILENT_MODE` is set to `true`, e.g. while running tests.
      - `['production']`: Disables logger when `NODE_ENV` is set to `production`.
  - `enablePrefix` *[Boolean]*: Enable prefixes which can contain emojis or other strings to be prepended to logs. This can also be toggled with the `ROOSEVELT_LOGGER_ENABLE_PREFIX` environment variable. Default: `true`.
    - On Windows, prefixes are always disabled at startup regardless of this param, because some Windows terminals can't render emoji. To enable them on Windows, set the `ROOSEVELT_LOGGER_ENABLE_PREFIX` environment variable to `true` or call `enablePrefix()`.

If the name of a param, a `type`, or a `color` looks like a typo, e.g. `enabled` instead of `enable`, an error is printed that suggests the supported one.

## API

When you create an instance of `roosevelt-logger`, the following properties will be available on the `logger` instance:

- `params` *[Object]*: The sanitized configuration this logger instance was created with.
- `silent` *[Boolean]*: Whether logging is currently suppressed. Toggled by `enableLogging()` and `disableLogging()`.
- `enableLogging()` *[Function]*: Enable the logger.
- `disableLogging()` *[Function]*: Disable the logger.
- `enablePrefix()` *[Function]*: Enable all log prefixes.
- `disablePrefix()` *[Function]*: Disable all log prefixes.
- `style(color, text)` *[Function]*: Returns text in a color of its own, to use as a log or as part of one. A color replaces that of the log type, while formats like `bold` are added to it.
  - `color` argument *[String]* or *[Array of Strings]*: Accepts the same colors as the `color` param documented above. If it isn't supported, the text is returned without a color.
  - `text` argument *[String]*: The text to set the color of. Anything else is converted to a string the same way it is when you log it.
- `createLogMethod(config)` *[Function]*: Programmatically create a new logger method. The same reserved names apply as for custom log types in the `methods` param.
  - `config` argument *[Object]*:
    - `name` *[String]*: New logger method name.
    - `enable` *[Boolean]*: Enable this log method. Default: `true`.
    - `type` *[String]*: What type of native log this custom log maps to.
      - Default: `info`.
      - Allowed values: `info`, `warn`, or `error`.
    - `prefix`: *[String]*: The string that prefixes any log entry. Set it to a falsy value (e.g. `false`, `null`, or an empty string) to disable the prefix. If not set, it will use the default prefix for the native type selected.
      - Default for warnings: `⚠️`.
      - Default for errors: `❌`.
      - Default for info: none.
    - `color`: *[String]* or *[Array of Strings]*: The color that the text will be set to. Accepts the same values as the `color` param documented above.

Example `createLogMethod` usage:

```js
logger.createLogMethod({
  name: 'dbError',
  type: 'error',
  prefix: '💥',
  color: 'red'
})

logger.dbError('Our whole stack is in crisis mode!')
// => 💥  Our whole stack is in crisis mode!
```

Example `style` usage:

```js
logger.error(logger.style(['blue', 'bold'], 'This error is bold and blue instead of red'))
// => ❌  This error is bold and blue instead of red

logger.log('🎧', `Listening on port ${logger.style('bold', 8080)}`)
// => 🎧  Listening on port 8080
```
