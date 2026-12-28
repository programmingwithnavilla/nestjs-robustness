export interface ExceptionClassification {
  readonly code: string;
  readonly message: string;
}

export interface ExceptionHandlingOptions {
  readonly classify: (error: unknown) => ExceptionClassification | undefined;
}
