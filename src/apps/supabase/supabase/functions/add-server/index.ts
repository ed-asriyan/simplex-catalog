// The `add-server` function: a request is answered by one call of `submissions`' `addServer`, on the database
// (`_shared/database.ts`), its answer put on the wire with the headers that let the website call
// it from any origin (`_shared/http.ts`).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { newSubmissions } from '../../../../../components/submissions/implementation/index.ts';
import { Database, secretClient } from '../_shared/database.ts';
import { request, response } from '../_shared/http.ts';

const submissions = newSubmissions(new Database(secretClient()));

Deno.serve(async (req) => response(await submissions.addServer(await request(req))));
