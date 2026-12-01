import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'events';
import type { RunEvent } from '@quality-intelligence/shared/types';

export type RunEventListener = (event: RunEvent) => void;

@Injectable()
export class RunEventsHub {
  private readonly emitter = new EventEmitter().setMaxListeners(0);

  publish(runId: string, event: RunEvent): void {
    this.emitter.emit(runId, event);
  }

  subscribe(runId: string, listener: RunEventListener): () => void {
    this.emitter.on(runId, listener);
    return () => this.emitter.off(runId, listener);
  }
}
