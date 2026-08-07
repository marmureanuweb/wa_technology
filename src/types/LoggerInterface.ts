// Just the logging methods
interface LoggerLike {
  warn(obj: unknown, msg?: string): void
  error(obj: unknown, msg?: string): void
  info(obj: unknown, msg?: string): void
}
