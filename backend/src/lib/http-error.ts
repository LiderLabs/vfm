// Throw this from services and routes to send a specific status + message to the client.
// The error handler in app.ts turns it into { error, message }.
export class HttpError extends Error {
    status: number;
    code: string;

    constructor(status: number, code: string, message: string) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.code = code;
    }
}
