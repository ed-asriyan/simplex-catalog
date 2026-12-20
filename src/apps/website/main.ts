// The website's composition root: the glue over the project's database and functions, and the website on it.

import { createClient } from '@supabase/supabase-js';
import { newWebsite } from '../../components/website/index';
import { Bots, Relays, Servers } from '../../glue/website/database';
import { Functions } from '../../glue/website/functions';
import { Website } from '../../glue/website/website';
import { settings, supabaseKey, supabaseUrl } from './settings';

const client = createClient(supabaseUrl, supabaseKey);
const glue = new Website(new Servers(client), new Bots(client), new Relays(client), new Functions(client));

newWebsite(glue, settings).mount(document.getElementById('app')!);
