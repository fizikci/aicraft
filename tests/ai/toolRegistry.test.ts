import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { ToolRegistry } from "@/ai/toolRegistry";

describe("AI tool registry", () => {
  it("rejects unknown tool calls", async () => {
    const registry = new ToolRegistry();

    await expect(
      registry.call({
        name: "missing_tool",
        arguments: {}
      })
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "UNKNOWN_TOOL"
      }
    });
  });

  it("validates arguments before handler execution", async () => {
    const handler = vi.fn();
    const registry = new ToolRegistry();

    registry.register({
      name: "tag_region",
      description: "Tag a world region.",
      schema: z.object({
        regionId: z.string(),
        name: z.string(),
        theme: z.string()
      }),
      handler
    });

    await expect(
      registry.call({
        name: "tag_region",
        arguments: {
          regionId: "spawn",
          name: "The First Hill"
        }
      })
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "INVALID_ARGUMENTS"
      }
    });

    expect(handler).not.toHaveBeenCalled();
  });
});
