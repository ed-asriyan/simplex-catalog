// The `add-bot` function: a request is answered by one call of `submissions`' `addBot`, on the database
// (`glue/database.ts`), its answer put on the wire with the headers that let the website call it
// from any origin (`glue/http.ts`).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { newSubmissions } from '../../components/submissions/implementation/index.ts';
import { Database, secretClient } from './glue/database.ts';
import { request, response } from './glue/http.ts';

const submissions = newSubmissions(new Database(secretClient()));

Deno.serve(async (req) => response(await submissions.addBot(await request(req))));
