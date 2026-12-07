export type LocalDevLogin = Readonly<{login: string; password: string}> | null;

/** Local-only credentials are read by server routes and passed to the menu only in development. */
export function getLocalDevLogin(): LocalDevLogin {
  if (process.env.NODE_ENV !== 'development') return null;

  const login = process.env.PRISONIDLE_DEV_LOGIN;
  const password = process.env.PRISONIDLE_DEV_PASSWORD;
  if (!login || !password) return null;

  return Object.freeze({login, password});
}
