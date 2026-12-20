const delays = [1000, 2000, 4000, 8000, 12000, 15000, 15000, 15000];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry only read-only requests. A lost POST response might already have created an account.
async function read(api, path, signal, onWait, sleep) {
  for (let i = 0; ; i++) {
    signal.throwIfAborted();
    try {
      const result = await api(path, undefined, signal);
      if (path === "health" ? result?.ready === true : result && "role" in result) return result;
      throw Object.assign(Error("The server is still starting. Please try again shortly."), { retryable: true });
    } catch (error) {
      if (!error.retryable || i === delays.length || signal.aborted) throw error;
      onWait();
      await sleep(delays[i]);
    }
  }
}

export async function authenticate(api, action, form, signal, onWait, sleep = pause) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(95000)]);
  await read(api, "health", deadline, onWait, sleep);
  deadline.throwIfAborted();
  let role;
  try {
    ({ role } = await api("auth/" + action, form, signal));
  } catch (error) {
    if (action === "signup" && error.retryable)
      throw Error("We couldn’t confirm signup. Try logging in before creating another account.");
    throw error;
  }
  const session = await read(api, "session", AbortSignal.any([signal, AbortSignal.timeout(45000)]), onWait, sleep);
  if (role !== form.role || session.role !== role)
    throw Error("Your browser did not keep the session. Allow cookies for PriceFlow and log in again.");
  return role;
}
