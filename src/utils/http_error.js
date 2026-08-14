export class HttpError extends Error {
  constructor(status_code, code, message, details) {
    if (message === undefined) {
      message = code;
      code = "REQUEST_FAILED";
    }

    super(message);
    this.name = "HttpError";
    this.status_code = status_code;
    this.code = code;
    this.details = details;
  }
}
