// What a request means before it is an address: its method and its JSON. Each function's address is read by
// its own module, and nothing here reaches outside but through the outbound port.

import type { Answer, Inbound, Outbound, Request } from '../../../ports/submissions/ports.ts';
import { AddBotLogic } from './add-bot.ts';
import { AddRelayLogic } from './add-relay.ts';
import { AddServerLogic } from './add-server.ts';

/** The body of a `POST`, or the answer to a request that is not one or whose body is not JSON. */
const bodyOf = (request: Request): { body: unknown } | { answer: Answer } => {
  if (request.method === 'OPTIONS') return { answer: { http: 204 } };
  if (request.method !== 'POST') return { answer: { http: 405, body: { error: 'Method Not Allowed' } } };
  try {
    return { body: JSON.parse(request.body) };
  } catch {
    return { answer: { http: 400, body: { error: 'Invalid JSON' } } };
  }
};

export class Submissions implements Inbound {
  private readonly server: AddServerLogic;
  private readonly bot: AddBotLogic;
  private readonly relay: AddRelayLogic;

  constructor(outbound: Outbound) {
    this.server = new AddServerLogic(outbound);
    this.bot = new AddBotLogic(outbound);
    this.relay = new AddRelayLogic(outbound);
  }

  addServer(request: Request): Promise<Answer> {
    const read = bodyOf(request);
    return 'answer' in read ? Promise.resolve(read.answer) : this.server.add(read.body);
  }

  addBot(request: Request): Promise<Answer> {
    const read = bodyOf(request);
    return 'answer' in read ? Promise.resolve(read.answer) : this.bot.add(read.body);
  }

  addRelay(request: Request): Promise<Answer> {
    const read = bodyOf(request);
    return 'answer' in read ? Promise.resolve(read.answer) : this.relay.add(read.body);
  }
}
