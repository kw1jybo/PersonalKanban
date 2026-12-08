import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/** Questions asked at a terminal. Each answer is `undefined` if the input ended or Ctrl+C was pressed. */
export interface Prompter {
  ask: (question: string) => Promise<string | undefined>;
  /** Like `ask`, but what is typed is not shown. */
  askHidden: (question: string) => Promise<string | undefined>;
  close: () => void;
}

export function createPrompter(
  input: NodeJS.ReadableStream & { isTTY?: boolean },
  output: NodeJS.WritableStream,
): Prompter {
  let hidden = false;
  // Readline echoes what is typed into its output. This one passes that on, except while hidden.
  const echo = new Writable({
    write(chunk: Buffer, _encoding, done) {
      if (!hidden) {
        output.write(chunk);
      }
      done();
    },
  });
  // At a terminal, Ctrl+C closes this, which ends the lines below.
  const readline = createInterface({ input, output: echo, terminal: input.isTTY === true });
  // Taken now, so that lines which arrive before they are asked for (piped input) are kept.
  const lines = readline[Symbol.asyncIterator]();

  async function ask(question: string): Promise<string | undefined> {
    output.write(question);
    const line = await lines.next();
    return line.done === true ? undefined : line.value;
  }

  return {
    ask,
    async askHidden(question) {
      const answer = ask(question);
      // Set after the question is written, which does not go through `echo` anyway.
      hidden = true;
      try {
        return await answer;
      } finally {
        hidden = false;
        output.write('\n');
      }
    },
    close: () => {
      readline.close();
    },
  };
}
