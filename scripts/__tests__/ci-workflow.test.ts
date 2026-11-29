import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../..");

describe("the CI workflow", () => {
  // The workflow without its comments.
  const workflow = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8").split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
  // Each job's lines, by its key under `jobs:`, up to the next job's key.
  const jobs: Record<string, string> = Object.fromEntries(
    workflow.split(/^jobs:\n/m)[1].split(/^(?=  [\w-]+:\n)/m).map((block) => [block.match(/^  ([\w-]+):/)![1], block]),
  );

  it("runs the unit tests in shards, every shard of the count it names once, and each reports on its own", () => {
    const shard = jobs["unit-shard"];
    const count = Number(shard.match(/--shard=\$\{\{ matrix\.shard \}\}\/(\d+)$/m)![1]);
    const legs = shard.match(/^ +shard: \[([\d, ]+)\]$/m)![1].split(",").map(Number);
    expect(legs).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    expect(shard).toContain(`name: Unit tests (\${{ matrix.shard }} of ${count})\n`);
    expect(shard).toMatch(/^ +fail-fast: false$/m);
  });

  it("names one job Unit tests, the check the ruleset requires, which passes only when every shard passed, whatever the shards did", () => {
    // A matrix entry's name counts too: it would be a second check of that name.
    expect(workflow.match(/^ +(- )?name: Unit tests$/gm)).toHaveLength(1);
    const gate = jobs["unit-tests"];
    expect(gate).toMatch(/^ {4}name: Unit tests$/m);
    expect(gate).toMatch(/^ {4}needs: unit-shard$/m);
    // A required check whose job is skipped counts as passed, so the gate runs when a shard fails or is cancelled too.
    expect(gate).toMatch(/^ {4}if: always\(\)$/m);
    expect(gate).toMatch(/^ +SHARDS: \$\{\{ needs\.unit-shard\.result \}\}$/m);
    expect(gate).toMatch(/^ +test "\$SHARDS" = success$/m);
  });
});
