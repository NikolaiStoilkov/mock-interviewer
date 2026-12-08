export abstract class DomainError extends Error {
  abstract readonly code: string;
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
export class InvalidInputError extends DomainError {
  readonly code = "INVALID_INPUT";
}
export class SessionNotFoundError extends DomainError {
  readonly code = "SESSION_NOT_FOUND";
}
export class InvalidStateError extends DomainError {
  readonly code = "INVALID_STATE";
}
export class ModelError extends DomainError {
  readonly code = "MODEL_ERROR";
  constructor(
    message: string,
    readonly retryable = true,
  ) {
    super(message);
  }
}
