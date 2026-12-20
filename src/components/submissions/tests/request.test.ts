import { assertEquals } from 'jsr:@std/assert@1';
import { newSubmissions } from '../index.ts';
import type { Inbound } from '../../../ports/submissions/ports.ts';
import { FakeDatabase } from './world.ts';

const FUNCTIONS: (keyof Inbound)[] = ['addServer', 'addBot', 'addRelay'];

// US-B43, US-C16, US-D17
Deno.test("a function answers the browser's preflight with 204, and stores nothing", async () => {
  for (const fn of FUNCTIONS) {
    const database = new FakeDatabase();
    assertEquals(await newSubmissions(database)[fn]({ method: 'OPTIONS', body: '' }), { http: 204 }, fn);
    assertEquals([database.servers, database.addresses, database.urls], [[], [], []], fn);
  }
});

// US-B43, US-C16, US-D17
Deno.test('a function refuses any method but POST with 405', async () => {
  for (const fn of FUNCTIONS) {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      assertEquals(
        await newSubmissions(new FakeDatabase())[fn]({ method, body: '{}' }),
        { http: 405, body: { error: 'Method Not Allowed' } },
        `${fn} ${method}`,
      );
    }
  }
});

// US-B43, US-C16, US-D17
Deno.test('a function refuses a body that is not JSON with 400', async () => {
  for (const fn of FUNCTIONS) {
    for (const body of ['', '{', 'uri=x']) {
      assertEquals(
        await newSubmissions(new FakeDatabase())[fn]({ method: 'POST', body }),
        { http: 400, body: { error: 'Invalid JSON' } },
        `${fn} ${JSON.stringify(body)}`,
      );
    }
  }
});
