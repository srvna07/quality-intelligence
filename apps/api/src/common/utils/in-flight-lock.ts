import { ConflictException } from '@nestjs/common';

export class InFlightLock {
  private readonly running = new Set<string>();

  constructor(private readonly busyMessage: string) {}

  async run<T>(key: string, work: () => Promise<T>): Promise<T> {
    if (this.running.has(key)) throw new ConflictException(this.busyMessage);
    this.running.add(key);
    try {
      return await work();
    } finally {
      this.running.delete(key);
    }
  }
}
