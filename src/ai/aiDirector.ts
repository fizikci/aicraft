import type { ToolCall } from "./toolRegistry";
import { z } from "zod";

import { ToolRegistry } from "./toolRegistry";
import type { TestWorld } from "../world/testWorld";

export interface AiProviderResponse {
  toolCalls: ToolCall[];
  malformedToolCalls?: MalformedToolCall[];
}

export interface MalformedToolCall {
  name?: string;
  reason: string;
}

export interface AiDirectorContext {
  regionId: string;
  worldFacts: Array<{
    factId: string;
    text: string;
  }>;
  loreEntries: Array<{
    loreId: string;
    title: string;
    body: string;
  }>;
  scenarioEntities: Array<{
    entityId: string;
    entityType: string;
    label: string;
    description: string;
    position?: {
      x: number;
      y: number;
      z: number;
    };
    parentEntityId?: string;
    relationToParent?: string;
    quantity?: number;
  }>;
  npcAnswers: Array<{
    questionId: string;
    npcId: string;
    prompt: string;
    answer: string;
  }>;
}

export interface AiProvider {
  generate(context: AiDirectorContext): Promise<AiProviderResponse>;
}

export interface AiDirectorOptions {
  provider: AiProvider;
  world: TestWorld;
}

export interface EnrichRegionInput {
  regionId: string;
}

export interface EnrichRegionResult {
  ok: boolean;
}

export class AiDirector {
  private readonly provider: AiProvider;
  private readonly registry: ToolRegistry;
  private readonly world: TestWorld;

  constructor(options: AiDirectorOptions) {
    this.provider = options.provider;
    this.world = options.world;
    this.registry = new ToolRegistry();

    this.registry.register({
      name: "tag_region",
      description: "Assign a stable name and theme to a region.",
      schema: z.object({
        regionId: z.string(),
        name: z.string(),
        theme: z.string()
      }),
      handler: ({ regionId, name, theme }) => {
        this.world.tagRegion(regionId, { name, theme });
      }
    });

    this.registry.register({
      name: "ask_player",
      description: "Let an NPC ask the player a short question.",
      schema: z.object({
        questionId: z.string().min(1).max(120),
        npcId: z.string().min(1).max(120),
        regionId: z.string().min(1).max(120),
        prompt: z.string().min(1).max(280)
      }),
      handler: ({ questionId, npcId, regionId, prompt }) => {
        this.world.askPlayer({ questionId, npcId, regionId, prompt });
      }
    });

    this.registry.register({
      name: "remember_world_fact",
      description: "Store durable world lore for future AI context.",
      schema: z.object({
        factId: z.string().min(1).max(120),
        regionId: z.string().min(1).max(120),
        text: z.string().min(1).max(500)
      }),
      handler: ({ factId, regionId, text }) => {
        this.world.rememberWorldFact({ factId, regionId, text });
      }
    });

    this.registry.register({
      name: "write_lore",
      description: "Create short inspectable lore attached to a region.",
      schema: z.object({
        loreId: z.string().min(1).max(120),
        regionId: z.string().min(1).max(120),
        title: z.string().min(1).max(120),
        body: z.string().min(1).max(1000)
      }),
      handler: ({ loreId, regionId, title, body }) => {
        this.world.writeLore({ loreId, regionId, title, body });
      }
    });

    this.registry.register({
      name: "add_scenario_entity",
      description:
        "Add a durable scenario object, NPC, structure, or contained item with a stable ID for later references.",
      schema: z.object({
        entityId: z.string().min(1).max(120),
        regionId: z.string().min(1).max(120),
        entityType: z.enum([
          "structure",
          "container",
          "item",
          "npc",
          "landmark"
        ]),
        label: z.string().min(1).max(120),
        description: z.string().min(1).max(500),
        position: z
          .object({
            x: z.number().int(),
            y: z.number().int(),
            z: z.number().int()
          })
          .nullable(),
        parentEntityId: z.string().min(1).max(120).nullable(),
        relationToParent: z
          .enum(["inside", "in_front_of", "on_top_of", "near"])
          .nullable(),
        quantity: z.number().int().positive().max(1000000).nullable()
      }),
      handler: ({
        entityId,
        regionId,
        entityType,
        label,
        description,
        position,
        parentEntityId,
        relationToParent,
        quantity
      }) => {
        this.world.addScenarioEntity({
          entityId,
          regionId,
          entityType,
          label,
          description,
          ...(position === null ? {} : { position }),
          ...(parentEntityId === null ? {} : { parentEntityId }),
          ...(relationToParent === null ? {} : { relationToParent }),
          ...(quantity === null ? {} : { quantity })
        });
      }
    });
  }

  async enrichRegion(input: EnrichRegionInput): Promise<EnrichRegionResult> {
    const context: AiDirectorContext = {
      regionId: input.regionId,
      worldFacts: this.world
        .getWorldFacts(input.regionId)
        .map(({ factId, text }) => ({ factId, text })),
      loreEntries: this.world
        .getLoreEntries(input.regionId)
        .map(({ loreId, title, body }) => ({ loreId, title, body })),
      scenarioEntities: this.world
        .getScenarioEntities(input.regionId)
        .map(
          ({
            entityId,
            entityType,
            label,
            description,
            position,
            parentEntityId,
            relationToParent,
            quantity
          }) => ({
            entityId,
            entityType,
            label,
            description,
            ...(position === undefined ? {} : { position }),
            ...(parentEntityId === undefined ? {} : { parentEntityId }),
            ...(relationToParent === undefined ? {} : { relationToParent }),
            ...(quantity === undefined ? {} : { quantity })
          })
        ),
      npcAnswers: this.world
        .getAnsweredNpcQuestions(input.regionId)
        .map(({ questionId, npcId, prompt, answer }) => ({
          questionId,
          npcId,
          prompt,
          answer
        }))
    };

    const response = await this.provider.generate(context);

    for (const malformedToolCall of response.malformedToolCalls ?? []) {
      this.world.aiLog.push({
        toolName: malformedToolCall.name ?? "unknown_tool_call",
        ok: false,
        errorCode: "MALFORMED_TOOL_CALL"
      });
    }

    for (const toolCall of response.toolCalls) {
      const result = await this.registry.call(toolCall);
      this.world.aiLog.push(
        result.ok
          ? {
              toolName: toolCall.name,
              ok: true
            }
          : {
              toolName: toolCall.name,
              ok: false,
              errorCode: result.error.code
            }
      );
    }

    return { ok: true };
  }
}
