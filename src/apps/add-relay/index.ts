// The `add-relay` function: a request is answered by one call of `submissions`' `addRelay`, on the database
// (`src/glue/add-relay/database.ts`), its answer put on the wire with the headers that let the website call
// it from any origin (`src/glue/add-relay/http.ts`).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { newSubmissions } from '../../components/submissions/index.ts';
import { Database, secretClient } from '../../glue/add-relay/database.ts';
import { request, response } from '../../glue/add-relay/http.ts';

const submissions = newSubmissions(new Database(secretClient()));

Deno.serve(async (req) => response(await submissions.addRelay(await request(req))));
