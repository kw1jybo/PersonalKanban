import { PassThrough, Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createPrompter } from '../src/prompter';

/** A prompter on made-up streams. `isTTY` is true for a person typing and false for piped input. */
function makeTerminal({ isTTY }: { isTTY: boolean }) {
  const input = Object.assign(new PassThrough(), { isTTY });
  let shown = '';
  const output = new Writable({
    write(chunk: Buffer, _encoding, done) {
      shown += chunk.toString();
      done();
    },
  });
  return { input, prompter: createPrompter(input, output), screen: () => shown };
}

describe('createPrompter with piped input', () => {
  it('answers in order, even when every line arrived before it was asked for', async () => {
    const { input, prompter } = makeTerminal({ isTTY: false });
    input.end('first\nsecond\n');

    const answers = [await prompter.ask('One: '), await prompter.askHidden('Two: ')];

    expect(answers).toEqual(['first', 'second']);
  });

  it('answers undefined once the input has ended', async () => {
    const { input, prompter } = makeTerminal({ isTTY: false });
    input.end();

    const answer = await prompter.ask('Anyone there? ');

    expect(answer).toBeUndefined();
  });
});

describe('createPrompter at a terminal', () => {
  it('shows what is typed', async () => {
    const { input, prompter, screen } = makeTerminal({ isTTY: true });

    const asking = prompter.ask('Name: ');
    input.write('Ada\r');
    const answer = await asking;
    prompter.close();

    expect(answer).toBe('Ada');
    expect(screen()).toContain('Name: Ada');
  });

  it('does not show a hidden answer', async () => {
    const { input, prompter, screen } = makeTerminal({ isTTY: true });

    const asking = prompter.askHidden('Password: ');
    input.write('secret words\r');
    const answer = await asking;
    prompter.close();

    expect(answer).toBe('secret words');
    expect(screen()).toBe('Password: \n');
  });

  it('shows typing again after a hidden answer', async () => {
    const { input, prompter, screen } = makeTerminal({ isTTY: true });
    const hidden = prompter.askHidden('Password: ');
    input.write('secret words\r');
    await hidden;

    const asking = prompter.ask('Name: ');
    input.write('Ada\r');
    await asking;
    prompter.close();

    expect(screen()).toContain('Name: Ada');
  });

  it('answers undefined on Ctrl+C', async () => {
    const { input, prompter } = makeTerminal({ isTTY: true });

    const asking = prompter.askHidden('Password: ');
    input.write('\u0003');
    const answer = await asking;

    expect(answer).toBeUndefined();
  });
});
