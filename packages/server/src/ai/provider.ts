import type { AIProvider } from '@altrverse/engine';
import type { ServerConfig } from '../config.js';
import { MockAIProvider } from './mockProvider.js';

/**
 * Provider factory. The engine's AIProvider port is the only contract; the
 * server owns implementations. Switching `AI_PROVIDER` env selects the one in
 * use — nothing in the engine or services changes.
 */
export function resolveProvider(config: Pick<ServerConfig, 'AI_PROVIDER'>): AIProvider {
  switch (config.AI_PROVIDER) {
    case 'mock':
      return new MockAIProvider();
    default:
      // lint/paths guarantee only known values reach here; stay deterministic.
      return new MockAIProvider();
  }
}