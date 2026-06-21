import { describe, expect, it } from "vitest";

import { AiDirector } from "@/ai/aiDirector";
import { createTestWorld } from "@/world/testWorld";

describe("AI Director", () => {
  it("applies a valid tag_region tool call from a fake provider", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "tag_region",
              arguments: {
                regionId: "spawn",
                name: "The First Hill",
                theme: "quiet mystery"
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getRegion("spawn")).toMatchObject({
      name: "The First Hill",
      theme: "quiet mystery"
    });
  });

  it("skips and logs invalid tool calls from a fake provider", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "tag_region",
              arguments: {
                regionId: "spawn",
                name: "Nameless Place"
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getRegion("spawn")).toBeUndefined();
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "tag_region",
        ok: false,
        errorCode: "INVALID_ARGUMENTS"
      })
    );
  });

  it("passes an NPC player's answer into the next AI Director request", async () => {
    const world = createTestWorld();
    world.askPlayer({
      questionId: "q1",
      npcId: "npc-cartographer",
      regionId: "spawn",
      prompt: "What do you hope lies beyond the ridge?"
    });
    world.answerNpcQuestion({
      questionId: "q1",
      answer: "An abandoned observatory with a broken star map."
    });

    let capturedContext: unknown;
    const director = new AiDirector({
      provider: {
        generate: async (context) => {
          capturedContext = context;
          return {
            toolCalls: [
              {
                name: "tag_region",
                arguments: {
                  regionId: "spawn",
                  name: "Starfall Ridge",
                  theme: "abandoned observatory"
                }
              }
            ]
          };
        }
      },
      world
    });

    await director.enrichRegion({ regionId: "spawn" });

    expect(capturedContext).toMatchObject({
      regionId: "spawn",
      npcAnswers: [
        {
          questionId: "q1",
          npcId: "npc-cartographer",
          prompt: "What do you hope lies beyond the ridge?",
          answer: "An abandoned observatory with a broken star map."
        }
      ]
    });
    expect(world.getRegion("spawn")).toMatchObject({
      name: "Starfall Ridge",
      theme: "abandoned observatory"
    });
  });

  it("applies a valid ask_player tool call from a fake provider", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "ask_player",
              arguments: {
                questionId: "q-ridge",
                npcId: "npc-cartographer",
                regionId: "spawn",
                prompt: "What should the ridge be hiding?"
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getPendingQuestion("q-ridge")).toMatchObject({
      questionId: "q-ridge",
      npcId: "npc-cartographer",
      regionId: "spawn",
      prompt: "What should the ridge be hiding?"
    });
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "ask_player",
        ok: true
      })
    );
  });

  it("rejects ask_player prompts that are too long", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "ask_player",
              arguments: {
                questionId: "q-too-long",
                npcId: "npc-cartographer",
                regionId: "spawn",
                prompt: "x".repeat(281)
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getPendingQuestion("q-too-long")).toBeUndefined();
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "ask_player",
        ok: false,
        errorCode: "INVALID_ARGUMENTS"
      })
    );
  });
});
