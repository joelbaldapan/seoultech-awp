import type { AppConfig } from '../../config.ts';
import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { createDictionaryRouter } from './dictionary.routes.ts';
import { DictionaryService } from './dictionary.service.ts';
import { CachingDictionaryProvider, dictionaryCacheMigrations } from './providers/cachingProvider.ts';
import type { DictionaryProvider } from './providers/DictionaryProvider.ts';
import { KrdictProvider } from './providers/krdictProvider.ts';
import { ManualDictionaryProvider } from './providers/manualProvider.ts';
import { RuleBasedKoreanTokenizer } from './tokenizer/ruleBasedKoreanTokenizer.ts';

export const DictionaryServiceKey = serviceKey<DictionaryService>('dictionary.service');

/** To add a dictionary, implement DictionaryProvider and choose it here. */
function chooseProvider(config: AppConfig): DictionaryProvider {
  if (config.krdictApiKey) return new KrdictProvider(config.krdictApiKey);
  return new ManualDictionaryProvider();
}

export const dictionaryModule: FeatureModule = {
  name: 'dictionary',
  basePath: 'dictionary',
  migrations: dictionaryCacheMigrations,
  register(ctx) {
    const base = chooseProvider(ctx.config);
    const provider = base.id === 'manual' ? base : new CachingDictionaryProvider(base, ctx.db);
    ctx.services.provide(DictionaryServiceKey, new DictionaryService(provider, new RuleBasedKoreanTokenizer()));
  },
  createRouter(ctx) {
    return createDictionaryRouter(ctx.services.get(DictionaryServiceKey));
  },
};
