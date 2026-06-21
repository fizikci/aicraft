import type { ToolCall } from "./toolRegistry";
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
  constructor(_options: AiDirectorOptions) {
    throw new Error("AiDirector is not implemented yet");
  }

  async enrichRegion(_input: EnrichRegionInput): Promise<EnrichRegionResult> {
    throw new Error("AiDirector.enrichRegion is not implemented yet");
  }
}
