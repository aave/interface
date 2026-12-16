// Server only: import from getServerSideProps / API routes, never from components.
import * as LaunchDarkly from '@launchdarkly/node-server-sdk';

let clientPromise: Promise<LaunchDarkly.LDClient> | undefined;

async function initialize(): Promise<LaunchDarkly.LDClient> {
  const sdkKey = process.env.LAUNCHDARKLY_SDK_KEY;
  if (!sdkKey) {
    throw new Error('LAUNCHDARKLY_SDK_KEY not set');
  }
  const client = LaunchDarkly.init(sdkKey, {
    logger: LaunchDarkly.basicLogger({ level: 'warn' }),
  });
  try {
    await client.waitForInitialization({ timeout: 5 });
  } catch (error) {
    if (!(error instanceof LaunchDarkly.LDTimeoutError)) {
      // Terminal failure (e.g. invalid SDK key): drop the client so the
      // caller can retry with a fresh one.
      client.close();
      throw error;
    }
    // On a timeout the SDK keeps connecting in the background, so keep the
    // client. Callers check `initialized()` before trusting its values.
    console.warn('LaunchDarkly not initialized, flags unknown', error);
  }
  return client;
}

export function getLDClient(): Promise<LaunchDarkly.LDClient | null> {
  if (!clientPromise) {
    clientPromise = initialize().catch((error) => {
      // Don't memoise the failure: the next request gets a fresh attempt.
      clientPromise = undefined;
      console.warn('LaunchDarkly initialization failed, using defaults', error);
      throw error;
    });
  }
  return clientPromise.catch(() => null);
}
