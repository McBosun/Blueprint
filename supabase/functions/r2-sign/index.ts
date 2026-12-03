// Supabase Edge Function "r2-sign": creates signed R2 upload URLs and handles deletion.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { AwsClient } from 'npm:aws4fetch@1.0.20';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const ACC = Deno.env.get('R2_ACCOUNT_ID')!;
const BUCKET = Deno.env.get('R2_BUCKET')!;

const aws = new AwsClient({
  accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID')!,
  secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY')!,
  service: 's3',
  region: 'auto'
});

const ENDPOINT = `https://${ACC}.r2.cloudflarestorage.com/${BUCKET}`;
const admin = createClient(URL_, SERVICE);

const LIMITS: Record<string, { max: number; types: RegExp }> = {
  videos: { max: 300 * 1048576, types: /^video\// },
  media: { max: 25 * 1048576, types: /^(image|audio|video)\// },
  sounds: { max: 25 * 1048576, types: /^audio\// },
  ads: { max: 40 * 1048576, types: /^(video|image)\// },
  avatars: { max: 3 * 1048576, types: /^image\// },
};

const cors = {
  'Access-Control-Allow-Origin': 'https://mcbosun.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

const reply = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: cors });

const enc = (key: string) => key.split('/').map(encodeURIComponent).join('/');
const okPath = (p: unknown) =>
  typeof p === 'string' && p.length < 300 && !p.includes('..') && !p.startsWith('/');

async function isAdmin(uid: string) {
  const { data } = await admin.from('bp_admins').select('user_id').eq('user_id', uid).maybeSingle();
  return !!data;
}

async function del(key: string) {
  const response = await aws.fetch(`${ENDPOINT}/${enc(key)}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 delete failed: ${response.status}`);
  }
}

async function list(prefix: string): Promise<string[]> {
  const response = await aws.fetch(
    `${ENDPOINT}?list-type=2&max-keys=1000&prefix=${encodeURIComponent(prefix)}`
  );
  if (!response.ok) throw new Error(`R2 list failed: ${response.status}`);
  const xml = await response.text();
  return [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) =>
    m[1].replace(/&amp;/g, '&')
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply({ ok: true });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);

  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) return reply({ error: 'Please sign in again.' }, 401);

    const { data, error } = await createClient(URL_, ANON).auth.getUser(token);
    if (error || !data?.user) return reply({ error: 'Please sign in again.' }, 401);

    const uid = data.user.id;
    const b = await req.json().catch(() => ({}));

    if (b.action === 'ping') return reply({ ok: true });

    if (b.action === 'put') {
      const L = LIMITS[b.bucket];
      if (!L || !okPath(b.path)) return reply({ error: 'Not allowed' }, 400);
      if (!String(b.path).startsWith(uid + '/')) return reply({ error: 'Not allowed' }, 403);
      if (b.bucket === 'ads' && !(await isAdmin(uid))) {
        return reply({ error: 'Only admins can upload ads' }, 403);
      }
      if (!L.types.test(String(b.type || ''))) {
        return reply({ error: 'That file type is not allowed here' }, 400);
      }
      if (!(Number(b.size) > 0) || Number(b.size) > L.max) {
        return reply({ error: 'That file is too large for this type' }, 400);
      }

      const objectKey = `${b.bucket}/${b.path}`;
      const signed = await aws.sign(
        new Request(`${ENDPOINT}/${enc(objectKey)}?X-Amz-Expires=900`, { method: 'PUT' }),
        { aws: { signQuery: true } }
      );
      return reply({ url: signed.url, key: objectKey, expires_in: 900 });
    }

    if (b.action === 'delete') {
      const files: [string, string][] = Array.isArray(b.files) ? b.files.slice(0, 100) : [];
      const adm = await isAdmin(uid);
      let n = 0;
      for (const [bucket, path] of files) {
        if (!LIMITS[bucket] || !okPath(path)) continue;
        if (!adm && !String(path).startsWith(uid + '/')) continue;
        await del(`${bucket}/${path}`);
        n++;
      }
      return reply({ deleted: n });
    }

    if (b.action === 'purge_user') {
      let n = 0;
      for (const bucket of Object.keys(LIMITS)) {
        for (const key of await list(`${bucket}/${uid}/`)) {
          await del(key);
          n++;
        }
      }
      return reply({ deleted: n });
    }

    if (b.action === 'purge') {
      if (!(await isAdmin(uid))) return reply({ error: 'Not allowed' }, 403);
      // This action requires the bp_r2_trash table. It is intentionally not enabled
      // until that table is confirmed to exist in this Supabase project.
      return reply({ error: 'Purge queue is not configured.' }, 501);
    }

    return reply({ error: 'Unknown action' }, 400);
  } catch (error) {
    console.error('r2-sign error:', error);
    return reply({ error: 'R2 operation failed.' }, 500);
  }
});
