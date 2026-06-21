import type { ToolCall } from "./toolRegistry";
import { z } from "zod";

import { ToolRegistry } from "./toolRegistry";
import type { TestWorld } from "../world/testWorld";

export interface AiProviderResponse {
  toolCalls: ToolCall[];
}

export interface AiDirectorContext {
  regionId: string;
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
  }

  async enrichRegion(input: EnrichRegionInput): Promise<EnrichRegionResult> {
    const context: AiDirectorContext = {
      regionId: input.regionId,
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
