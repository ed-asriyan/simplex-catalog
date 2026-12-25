// The HTTP half of the function: the request as `submissions` reads it, and its answer as the wire carries it.
// The website calls the function from its own origin, so every answer lets any origin read it.

import type { Answer, Request } from '../../../../../components/submissions/ports/ports.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info',
};

/** Its method, and its body as text. */
export const request = async (req: globalThis.Request): Promise<Request> => ({
  method: req.method,
  body: await req.text(),
});

/** The answer, its body as JSON but for 204; a refusal is logged. */
export const response = (answer: Answer): Response => {
  if (answer.http === 204) return new Response(null, { status: 204, headers: CORS });
  console.error(answer.http, answer.body);
  return new Response(JSON.stringify(answer.body), { status: answer.http, headers: CORS });
};
