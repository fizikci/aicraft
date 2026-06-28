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
