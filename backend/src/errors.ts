export class AppError extends Error {
    constructor(
      public readonly statusCode: number,
      public readonly code: string,
      message: string,
      public readonly details?: unknown,
    ) {
      super(message);
      this.name = 'AppError';
    }
  }
  
  // 400: the request itself is malformed or fails validation
  export const badRequest = (code: string, message: string, details?: unknown) =>
    new AppError(400, code, message, details);
  
  // 404: the thing the URL points at does not exist
  export const notFound = (code: string, message: string, details?: unknown) =>
    new AppError(404, code, message, details);
  
  // 409: the request conflicts with data that is already stored
  export const conflict = (code: string, message: string, details?: unknown) =>
    new AppError(409, code, message, details);
  
  // 422: the request is well-formed but breaks a business rule
  export const unprocessable = (code: string, message: string, details?: unknown) =>
    new AppError(422, code, message, details);
