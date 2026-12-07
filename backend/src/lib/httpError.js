/** An error that the API sends to the caller with an HTTP status. */
export class HttpError extends Error {
	/**
	 * @param {number} status - HTTP status
	 * @param {string} message - Shown to the caller
	 */
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}
