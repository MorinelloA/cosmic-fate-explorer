import { spawnSync } from "node:child_process";

/** Puts questions to the kernel's command-line program, which `command` starts, and returns its answers in the same order. */
export function ask(command: readonly string[], questions: readonly string[]): string[] {
  if (questions.length === 0) return [];
  const [program = "", ...options] = command;
  const run = spawnSync(program, options, { input: questions.join("\n") + "\n", encoding: "utf8", maxBuffer: 2 ** 30 });
  if (run.error) throw run.error;
  const answers = run.stdout.split("\n").slice(0, -1);
  if (run.status !== 0 || answers.length !== questions.length) {
    throw new Error(`The kernel ended with ${run.status}, after ${answers.length} of ${questions.length} answers. ${run.stderr}`);
  }
  return answers;
}
