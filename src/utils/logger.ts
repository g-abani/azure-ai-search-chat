export class Logger {
  private static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  private static instance: Logger;

  public static info(message: string, meta?: any): void {
    Logger.getInstance().log('INFO', message, meta);
  }

  public static error(message: string, error?: any): void {
    Logger.getInstance().log('ERROR', message, error);
  }

  public static warn(message: string, meta?: any): void {
    Logger.getInstance().log('WARN', message, meta);
  }

  public static debug(message: string, meta?: any): void {
    if (process.env.NODE_ENV === 'development') {
      Logger.getInstance().log('DEBUG', message, meta);
    }
  }

  private log(level: string, message: string, meta?: any): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${level}: ${message}`;
    
    if (meta) {
      console.log(logMessage, meta);
    } else {
      console.log(logMessage);
    }
  }
}
