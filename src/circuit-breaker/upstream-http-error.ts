export class UpstreamHttpError extends Error {
  constructor(readonly status: number) {
    super(`Upstream returned HTTP ${status}`);
    this.name = 'UpstreamHttpError';
  }
}
