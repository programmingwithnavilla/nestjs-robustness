export class ChaosInjectedError extends Error {
  constructor(readonly scope: string) {
    super(`Chaos testing injected a failure in scope ${scope}`);
    this.name = 'ChaosInjectedError';
  }
}
