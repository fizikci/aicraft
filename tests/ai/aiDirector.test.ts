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

  it("logs malformed provider tool calls before applying valid calls", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          malformedToolCalls: [
            {
              name: "write_lore",
              reason: "Function call arguments are not valid JSON"
            }
          ],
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
    expect(world.aiLog).toEqual([
      {
        toolName: "write_lore",
        ok: false,
        errorCode: "MALFORMED_TOOL_CALL"
      },
      {
        toolName: "tag_region",
        ok: true
      }
    ]);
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

  it("applies a valid remember_world_fact tool call from a fake provider", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "remember_world_fact",
              arguments: {
                factId: "fact-signal-road",
                regionId: "spawn",
                text: "The eastern ridge was once used as a signal road."
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getWorldFacts("spawn")).toContainEqual({
      factId: "fact-signal-road",
      regionId: "spawn",
      text: "The eastern ridge was once used as a signal road."
    });
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "remember_world_fact",
        ok: true
      })
    );
  });

  it("includes remembered world facts in the next AI Director request", async () => {
    const world = createTestWorld();
    world.rememberWorldFact({
      factId: "fact-observatory",
      regionId: "spawn",
      text: "A cracked observatory lens is buried under the hill."
    });

    let capturedContext: unknown;
    const director = new AiDirector({
      provider: {
        generate: async (context) => {
          capturedContext = context;
          return { toolCalls: [] };
        }
      },
      world
    });

    await director.enrichRegion({ regionId: "spawn" });

    expect(capturedContext).toMatchObject({
      regionId: "spawn",
      worldFacts: [
        {
          factId: "fact-observatory",
          text: "A cracked observatory lens is buried under the hill."
        }
      ]
    });
  });

  it("rejects remembered world facts that are too long", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "remember_world_fact",
              arguments: {
                factId: "fact-too-long",
                regionId: "spawn",
                text: "x".repeat(501)
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getWorldFacts("spawn")).toEqual([]);
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "remember_world_fact",
        ok: false,
        errorCode: "INVALID_ARGUMENTS"
      })
    );
  });

  it("applies a valid write_lore tool call from a fake provider", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "write_lore",
              arguments: {
                loreId: "lore-ridge-sign",
                regionId: "spawn",
                title: "Signal Road",
                body: "Three stones point east. The old watchers followed them."
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getLoreEntries("spawn")).toContainEqual({
      loreId: "lore-ridge-sign",
      regionId: "spawn",
      title: "Signal Road",
      body: "Three stones point east. The old watchers followed them."
    });
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "write_lore",
        ok: true
      })
    );
  });

  it("includes lore entries in the next AI Director request", async () => {
    const world = createTestWorld();
    world.writeLore({
      loreId: "lore-observatory-note",
      regionId: "spawn",
      title: "Broken Lens",
      body: "The lens still turns toward a missing star."
    });

    let capturedContext: unknown;
    const director = new AiDirector({
      provider: {
        generate: async (context) => {
          capturedContext = context;
          return { toolCalls: [] };
        }
      },
      world
    });

    await director.enrichRegion({ regionId: "spawn" });

    expect(capturedContext).toMatchObject({
      regionId: "spawn",
      loreEntries: [
        {
          loreId: "lore-observatory-note",
          title: "Broken Lens",
          body: "The lens still turns toward a missing star."
        }
      ]
    });
  });

  it("rejects lore entries with overlong body text", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "write_lore",
              arguments: {
                loreId: "lore-too-long",
                regionId: "spawn",
                title: "Too Long",
                body: "x".repeat(1001)
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getLoreEntries("spawn")).toEqual([]);
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "write_lore",
        ok: false,
        errorCode: "INVALID_ARGUMENTS"
      })
    );
  });

  it("adds scenario entities with stable IDs and parent references", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "add_scenario_entity",
              arguments: {
                entityId: "house-ridge",
                regionId: "spawn",
                entityType: "structure",
                label: "Ridge House",
                description: "A small house on the ridge.",
                position: { x: 12, y: 7, z: -4 },
                parentEntityId: null,
                relationToParent: null,
                quantity: null
              }
            },
            {
              name: "add_scenario_entity",
              arguments: {
                entityId: "chest-ridge",
                regionId: "spawn",
                entityType: "container",
                label: "Ridge Chest",
                description: "A chest inside the ridge house.",
                position: null,
                parentEntityId: "house-ridge",
                relationToParent: "inside",
                quantity: null
              }
            },
            {
              name: "add_scenario_entity",
              arguments: {
                entityId: "gold-ridge",
                regionId: "spawn",
                entityType: "item",
                label: "Gold",
                description: "Gold stored in the ridge chest.",
                position: null,
                parentEntityId: "chest-ridge",
                relationToParent: "inside",
                quantity: 10
              }
            },
            {
              name: "add_scenario_entity",
              arguments: {
                entityId: "npc-ridge-keeper",
                regionId: "spawn",
                entityType: "npc",
                label: "Ridge Keeper",
                description: "An NPC waiting in front of the house.",
                position: null,
                parentEntityId: "house-ridge",
                relationToParent: "in_front_of",
                quantity: null
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getScenarioEntities("spawn")).toEqual([
      {
        entityId: "house-ridge",
        regionId: "spawn",
        entityType: "structure",
        label: "Ridge House",
        description: "A small house on the ridge.",
        position: { x: 12, y: 7, z: -4 }
      },
      {
        entityId: "chest-ridge",
        regionId: "spawn",
        entityType: "container",
        label: "Ridge Chest",
        description: "A chest inside the ridge house.",
        parentEntityId: "house-ridge",
        relationToParent: "inside"
      },
      {
        entityId: "gold-ridge",
        regionId: "spawn",
        entityType: "item",
        label: "Gold",
        description: "Gold stored in the ridge chest.",
        parentEntityId: "chest-ridge",
        relationToParent: "inside",
        quantity: 10
      },
      {
        entityId: "npc-ridge-keeper",
        regionId: "spawn",
        entityType: "npc",
        label: "Ridge Keeper",
        description: "An NPC waiting in front of the house.",
        parentEntityId: "house-ridge",
        relationToParent: "in_front_of"
      }
    ]);
    expect(world.aiLog).toEqual([
      {
        toolName: "add_scenario_entity",
        ok: true
      },
      {
        toolName: "add_scenario_entity",
        ok: true
      },
      {
        toolName: "add_scenario_entity",
        ok: true
      },
      {
        toolName: "add_scenario_entity",
        ok: true
      }
    ]);
  });

  it("includes scenario entity IDs in the next AI Director request", async () => {
    const world = createTestWorld();
    world.addScenarioEntity({
      entityId: "house-ridge",
      regionId: "spawn",
      entityType: "structure",
      label: "Ridge House",
      description: "A small house on the ridge.",
      position: { x: 12, y: 7, z: -4 }
    });
    world.addScenarioEntity({
      entityId: "chest-ridge",
      regionId: "spawn",
      entityType: "container",
      label: "Ridge Chest",
      description: "A chest inside the ridge house.",
      parentEntityId: "house-ridge",
      relationToParent: "inside"
    });

    let capturedContext: unknown;
    const director = new AiDirector({
      provider: {
        generate: async (context) => {
          capturedContext = context;
          return { toolCalls: [] };
        }
      },
      world
    });

    await director.enrichRegion({ regionId: "spawn" });

    expect(capturedContext).toMatchObject({
      regionId: "spawn",
      scenarioEntities: [
        {
          entityId: "house-ridge",
          entityType: "structure",
          label: "Ridge House",
          description: "A small house on the ridge.",
          position: { x: 12, y: 7, z: -4 }
        },
        {
          entityId: "chest-ridge",
          entityType: "container",
          label: "Ridge Chest",
          description: "A chest inside the ridge house.",
          parentEntityId: "house-ridge",
          relationToParent: "inside"
        }
      ]
    });
  });

  it("rejects scenario entities that reference an unknown parent ID", async () => {
    const world = createTestWorld();
    const director = new AiDirector({
      provider: {
        generate: async () => ({
          toolCalls: [
            {
              name: "add_scenario_entity",
              arguments: {
                entityId: "gold-ridge",
                regionId: "spawn",
                entityType: "item",
                label: "Gold",
                description: "Gold stored in a missing chest.",
                position: null,
                parentEntityId: "missing-chest",
                relationToParent: "inside",
                quantity: 10
              }
            }
          ]
        })
      },
      world
    });

    const result = await director.enrichRegion({ regionId: "spawn" });

    expect(result.ok).toBe(true);
    expect(world.getScenarioEntities("spawn")).toEqual([]);
    expect(world.aiLog).toContainEqual(
      expect.objectContaining({
        toolName: "add_scenario_entity",
        ok: false,
        errorCode: "HANDLER_ERROR"
      })
    );
  });
});
