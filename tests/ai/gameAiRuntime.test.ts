import { describe, expect, it, vi } from "vitest";

import type { AiProvider } from "@/ai/aiDirector";
import { GameAiRuntime } from "@/ai/gameAiRuntime";
import { createTestWorld } from "@/world/testWorld";

describe("GameAiRuntime", () => {
  it("enriches a new region once and records debug entries", async () => {
    const world = createTestWorld();
    const provider: AiProvider = {
      generate: vi.fn(async () => ({
        toolCalls: [
          {
            name: "tag_region",
            arguments: {
              regionId: "region:0:0",
              name: "Signal Grass",
              theme: "quiet signals"
            }
          },
          {
            name: "write_lore",
            arguments: {
              loreId: "lore-signal-grass",
              regionId: "region:0:0",
              title: "Signal Grass",
              body: "The grass leans toward a silent hill."
            }
          },
          {
            name: "ask_player",
            arguments: {
              questionId: "q-signal-grass",
              npcId: "npc-scout",
              regionId: "region:0:0",
              prompt: "What do you think the grass is listening for?"
            }
          }
        ]
      }))
    };
    const runtime = new GameAiRuntime({ provider, world });

    await runtime.enterRegion("region:0:0");
    await runtime.enterRegion("region:0:0");

    expect(provider.generate).toHaveBeenCalledTimes(1);
    expect(world.getRegion("region:0:0")).toEqual({
      name: "Signal Grass",
      theme: "quiet signals"
    });
    expect(world.getLoreEntries("region:0:0")).toHaveLength(1);
    const snapshot = runtime.snapshot();

    expect(snapshot).toMatchObject({
      currentRegionId: "region:0:0",
      status: "ready",
      region: {
        name: "Signal Grass",
        theme: "quiet signals"
      },
      pendingQuestion: {
        questionId: "q-signal-grass"
      }
    });
    expect(snapshot.debugEntries).toEqual(
      expect.arrayContaining([
        {
          kind: "request",
          regionId: "region:0:0",
          status: "started"
        },
        {
          kind: "request",
          regionId: "region:0:0",
          status: "applied"
        },
        {
          kind: "request",
          regionId: "region:0:0",
          status: "skipped"
        },
        {
          kind: "tool",
          regionId: "region:0:0",
          toolName: "tag_region",
          ok: true
        }
      ])
    );
  });

  it("times out slow enrichment and keeps the game playable", async () => {
    const world = createTestWorld();
    const provider: AiProvider = {
      generate: () => new Promise(() => undefined)
    };
    const runtime = new GameAiRuntime({
      provider,
      world,
      timeoutMs: 1
    });

    await runtime.enterRegion("region:0:0");

    expect(runtime.snapshot()).toMatchObject({
      currentRegionId: "region:0:0",
      status: "fallback",
      debugEntries: [
        {
          kind: "request",
          regionId: "region:0:0",
          status: "started"
        },
        {
          kind: "request",
          regionId: "region:0:0",
          status: "timeout"
        }
      ]
    });
  });

  it("feeds a player answer into a refreshed enrichment request", async () => {
    const world = createTestWorld();
    const contexts: unknown[] = [];
    const provider: AiProvider = {
      generate: vi.fn(async (context) => {
        contexts.push(context);

        return {
          toolCalls: [
            {
              name: "ask_player",
              arguments: {
                questionId: "q-ridge",
                npcId: "npc-cartographer",
                regionId: "region:0:0",
                prompt: "What should be beyond the ridge?"
              }
            }
          ]
        };
      })
    };
    const runtime = new GameAiRuntime({ provider, world });

    await runtime.enterRegion("region:0:0");
    runtime.answerPendingQuestion("An observatory with a broken star map.");
    await runtime.enterRegion("region:0:0", { refresh: true });

    expect(contexts[1]).toMatchObject({
      npcAnswers: [
        {
          questionId: "q-ridge",
          npcId: "npc-cartographer",
          prompt: "What should be beyond the ridge?",
          answer: "An observatory with a broken star map."
        }
      ]
    });
    expect(runtime.snapshot().pendingQuestion).toBeUndefined();
  });
});
