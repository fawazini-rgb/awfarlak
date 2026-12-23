// «صوّر ورقة المقاضي» (fixed feature 11): reads a photo of a handwritten shopping list and returns its items.
// Runs on Vercel as a server function, so the Anthropic key (Vercel env ANTHROPIC_API_KEY) never reaches the browser.
// Fawaz approved paying for this from his API balance (2026-12-23); Claude Haiku costs well under a fils per photo.
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';

const schema = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'The item as a shop would name it, in Arabic, with brand and size if written' },
          qty: { type: 'integer', description: 'How many, 1 if not written' },
        },
        required: ['name', 'qty'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
} as const;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

export async function POST(request: Request): Promise<Response> {
  // The site is private to its owner: only a browser holding the owner's key cookie may spend the API balance.
  if (!(request.headers.get('cookie') ?? '').includes('awf_k=2d9fbec1b883')) return json({ error: 'not allowed' }, 403);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'no key' }, 503);
  const { image, type } = (await request.json().catch(() => ({}))) as { image?: string; type?: string };
  if (!image || image.length > 3_000_000) return json({ error: 'bad image' }, 400);
  const media_type = type === 'image/png' ? 'image/png' : 'image/jpeg';

  const client = new Anthropic();
  try {
    const out = await client.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 2000,
      output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
      system: `You read a photo of a shopping list from Kuwait, often handwritten in Arabic (Kuwaiti dialect) or English.
List every item on it, in order. Write each item the way a supermarket would name it in Arabic: fix spelling, turn dialect into
the usual product word (e.g. "عيش" is rice, "دياي" is chicken, "كلينكس" is tissues, "روب" is yoghurt), keep any brand and size
that is written. Put the count in qty when a number of packs is written. Leave out crossed-out lines and anything that is not
something to buy. If the photo is not a shopping list, return no items.`,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type, data: image } },
        { type: 'text', text: 'اقرأ قائمة المقاضي هذي.' },
      ] }],
    });
    if (out.stop_reason === 'refusal') return json({ items: [] });
    return json({ items: (out.parsed_output?.items ?? []).slice(0, 60) });
  } catch (e) {
    console.log('read-list:', (e as Error).message.slice(0, 200));
    return json({ error: 'read failed' }, 502);
  }
}
