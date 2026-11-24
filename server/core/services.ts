export interface ServiceKey<T> {
  readonly name: string;
  /** Phantom field that carries the service type; never set at runtime. */
  readonly type?: T;
}

export function serviceKey<T>(name: string): ServiceKey<T> {
  return { name };
}

export class ServiceRegistry {
  private readonly services = new Map<string, unknown>();

  provide<T>(key: ServiceKey<T>, service: T): void {
    if (this.services.has(key.name)) {
      throw new Error(`Service "${key.name}" is already registered.`);
    }
    this.services.set(key.name, service);
  }

  get<T>(key: ServiceKey<T>): T {
    if (!this.services.has(key.name)) {
      throw new Error(`Service "${key.name}" is not registered. Check the module order in server/modules/index.ts.`);
    }
    return this.services.get(key.name) as T;
  }
}
