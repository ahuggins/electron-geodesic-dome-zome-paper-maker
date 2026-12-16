// Prints each test file as it starts, so a slow one doesn't look like a hang.
// File names rather than test names: a test's own "started" message can't get
// out until its work is over.
import { basename } from 'node:path';
import type { TestEvent } from 'node:test/reporters';

export default async function* running(events: AsyncIterable<TestEvent>) {
  for await (const event of events) {
    // Each file counts as a test too, named by its path.
    if (event.type === 'test:dequeue' && event.data.name.endsWith('.test.ts')) {
      yield `… running ${basename(event.data.name)}\n`;
    }
  }
}
