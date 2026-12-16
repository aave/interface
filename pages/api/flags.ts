import type { NextApiRequest, NextApiResponse } from 'next';
import { FLAGS } from 'src/flags/definitions';

// Flag definitions for the Vercel Toolbar's Flags Explorer, served at /.well-known/vercel/flags
// through a rewrite in next.config.js.

function optionsForFlag(def: (typeof FLAGS)[keyof typeof FLAGS]) {
  if (typeof def.default === 'boolean') {
    return [
      { value: true, label: 'Enabled' },
      { value: false, label: 'Disabled' },
    ];
  }
  return undefined;
}

const definitions = Object.fromEntries(
  Object.values(FLAGS).map((def) => {
    const options = optionsForFlag(def);
    return [
      def.key,
      {
        description: def.description,
        ...(options ? { options } : {}),
        origin: 'https://app.launchdarkly.com/',
      },
    ];
  })
);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const flagsSecret = process.env.FLAGS_SECRET;
  if (!flagsSecret) {
    return res.status(403).json({ error: 'Flags endpoint not configured' });
  }

  try {
    const { verifyAccess, version } = await import('flags');
    const verified = await verifyAccess(req.headers.authorization ?? '', flagsSecret);
    if (!verified) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    res.setHeader('x-flags-sdk-version', version);
    return res.status(200).json({ definitions });
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}
