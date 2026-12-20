// The `add-bot` function: a request is answered by one call of `submissions`' `addBot`, on the database
// (`src/glue/add-bot/database.ts`), its answer put on the wire with the headers that let the website call it
// from any origin (`src/glue/add-bot/http.ts`).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { newSubmissions } from '../../components/submissions/index.ts';
import { Database, secretClient } from '../../glue/add-bot/database.ts';
import { request, response } from '../../glue/add-bot/http.ts';

const submissions = newSubmissions(new Database(secretClient()));

Deno.serve(async (req) => response(await submissions.addBot(await request(req))));
