/** Let one caller cancel waiting without aborting a request shared by the cache. */
export function waitForPWebRequest<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return request;
  if (signal.aborted) return Promise.reject(signal.reason ?? abortError());
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {cleanup();reject(signal.reason ?? abortError());};
    signal.addEventListener('abort', onAbort, {once: true});
    request.then(
      value => {cleanup();resolve(value);},
      error => {cleanup();reject(error);},
    );
  });
}

function abortError(): Error {
  const error = new Error('The operation was aborted');
  error.name = 'AbortError';
  return error;
}
