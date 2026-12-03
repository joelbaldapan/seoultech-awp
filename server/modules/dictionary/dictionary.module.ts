import type { AppConfig } from '../../config.ts';
import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { createDictionaryRouter } from './dictionary.routes.ts';
import { DictionaryService } from './dictionary.service.ts';
import { CachingDictionaryProvider, dictionaryCacheMigrations } from './providers/cachingProvider.ts';
import type { DictionaryProvider } from './providers/DictionaryProvider.ts';
import { FallbackDictionaryProvider } from './providers/fallbackProvider.ts';
import { KrdictProvider } from './providers/krdictProvider.ts';
import { WiktionaryProvider } from './providers/wiktionaryProvider.ts';
import { RuleBasedKoreanTokenizer } from './tokenizer/ruleBasedKoreanTokenizer.ts';

export const DictionaryServiceKey = serviceKey<DictionaryService>('dictionary.service');

/**
 * To add a dictionary, implement DictionaryProvider and add it to this list.
 * KRDict (learner-friendly, needs a free key) goes first when configured; Wiktionary
 * needs no key and covers the rest.
 */
function chooseProvider(config: AppConfig): DictionaryProvider {
  const providers: DictionaryProvider[] = [];
  if (config.krdictApiKey) providers.push(new KrdictProvider(config.krdictApiKey));
  providers.push(new WiktionaryProvider());
  return providers.length === 1 ? providers[0]! : new FallbackDictionaryProvider(providers);
}

export const dictionaryModule: FeatureModule = {
  name: 'dictionary',
  basePath: 'dictionary',
  migrations: dictionaryCacheMigrations,
  register(ctx) {
    const provider = new CachingDictionaryProvider(chooseProvider(ctx.config), ctx.db);
    ctx.services.provide(DictionaryServiceKey, new DictionaryService(provider, new RuleBasedKoreanTokenizer()));
  },
  createRouter(ctx) {
    return createDictionaryRouter(ctx.services.get(DictionaryServiceKey));
  },
};
