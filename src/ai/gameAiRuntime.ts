import { AiDirector, type AiProvider } from "./aiDirector";
import type {
  AiLogEntry,
  LoreEntry,
  PlayerQuestionInput,
  Region,
  ScenarioEntity,
  TestWorld
} from "../world/testWorld";
import { CHUNK_SIZE } from "../world/constants";

export type AiRuntimeStatus = "idle" | "loading" | "ready" | "fallback";

export type AiDebugEntry =
  | {
      kind: "request";
      regionId: string;
      status: "started" | "applied" | "skipped" | "timeout" | "failed";
      message?: string;
    }
  | {
      kind: "tool";
      regionId: string;
      toolName: string;
      ok: boolean;
      errorCode?: string;
    };

export interface GameAiSnapshot {
  currentRegionId?: string;
  status: AiRuntimeStatus;
  region?: Region;
  loreEntries: LoreEntry[];
  scenarioEntities: ScenarioEntity[];
  pendingQuestion?: PlayerQuestionInput;
  debugEntries: AiDebugEntry[];
}

export interface GameAiRuntimeOptions {
  provider: AiProvider;
  world: TestWorld;
  timeoutMs?: number;
}

export interface EnterRegionOptions {
  refresh?: boolean;
}

const DEFAULT_TIMEOUT_MS = 2500;

export class GameAiRuntime {
  private readonly director: AiDirector;
  private readonly enrichedRegions = new Set<string>();
  private readonly debugEntries: AiDebugEntry[] = [];
  private readonly timeoutMs: number;
  private readonly world: TestWorld;
  private currentRegionId: string | undefined;
  private status: AiRuntimeStatus = "idle";

  constructor(options: GameAiRuntimeOptions) {
    this.world = options.world;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.director = new AiDirector({
      provider: options.provider,
      world: options.world
    });
  }

  async enterRegion(
    regionId: string,
    options: EnterRegionOptions = {}
  ): Promise<void> {
    this.currentRegionId = regionId;

    if (!options.refresh && this.enrichedRegions.has(regionId)) {
      this.debugEntries.push({
        kind: "request",
        regionId,
        status: "skipped"
      });
      return;
    }

    const logStart = this.world.aiLog.length;
    this.status = "loading";
    this.debugEntries.push({
      kind: "request",
      regionId,
      status: "started"
    });

    try {
      await withTimeout(
        this.director.enrichRegion({ regionId }),
        this.timeoutMs,
        "AI enrichment timed out"
      );
      this.enrichedRegions.add(regionId);
      this.status = "ready";
      this.debugEntries.push({
        kind: "request",
        regionId,
        status: "applied"
      });
      this.appendToolDebugEntries(regionId, this.world.aiLog.slice(logStart));
    } catch (error) {
      this.status = "fallback";
      this.debugEntries.push({
        kind: "request",
        regionId,
        status: error instanceof TimeoutError ? "timeout" : "failed",
        message: error instanceof Error ? error.message : "AI enrichment failed"
      });
    }
  }

  answerPendingQuestion(answer: string): boolean {
    const question = this.pendingQuestion();

    if (question === undefined) {
      return false;
    }

    this.world.answerNpcQuestion({
      questionId: question.questionId,
      answer
    });
    return true;
  }

  snapshot(): GameAiSnapshot {
    const currentRegionId = this.currentRegionId;
    const snapshot: GameAiSnapshot = {
      status: this.status,
      loreEntries:
        currentRegionId === undefined
          ? []
          : this.world.getLoreEntries(currentRegionId),
      scenarioEntities:
        currentRegionId === undefined
          ? []
          : this.world.getScenarioEntities(currentRegionId),
      debugEntries: [...this.debugEntries]
    };

    if (currentRegionId === undefined) {
      return snapshot;
    }

    snapshot.currentRegionId = currentRegionId;

    const region = this.world.getRegion(currentRegionId);
    if (region !== undefined) {
      snapshot.region = region;
    }

    const pendingQuestion = this.pendingQuestion();
    if (pendingQuestion !== undefined) {
      snapshot.pendingQuestion = pendingQuestion;
    }

    return snapshot;
  }

  private pendingQuestion(): PlayerQuestionInput | undefined {
    if (this.currentRegionId === undefined) {
      return undefined;
    }

    return this.world.getPendingQuestions(this.currentRegionId)[0];
  }

  private appendToolDebugEntries(
    regionId: string,
    toolEntries: AiLogEntry[]
  ): void {
    for (const entry of toolEntries) {
      this.debugEntries.push({
        kind: "tool",
        regionId,
        toolName: entry.toolName,
        ok: entry.ok,
        ...(entry.errorCode === undefined ? {} : { errorCode: entry.errorCode })
      });
    }
  }
}

export function createDemoAiProvider(): AiProvider {
  return {
    async generate(context) {
      const suffix = context.npcAnswers.length > 0 ? "-answered" : "";
      const scenarioOrigin = scenarioOriginFromRegionId(context.regionId);

      return {
        toolCalls: [
          {
            name: "tag_region",
            arguments: {
              regionId: context.regionId,
              name:
                context.npcAnswers.length > 0
                  ? "Answerwake Fields"
                  : "Signal Grass",
              theme:
                context.npcAnswers.length > 0
                  ? `shaped by: ${context.npcAnswers[0]?.answer ?? "memory"}`
                  : "quiet signals"
            }
          },
          {
            name: "write_lore",
            arguments: {
              loreId: `lore-${context.regionId}${suffix}`,
              regionId: context.regionId,
              title:
                context.npcAnswers.length > 0 ? "A New Reply" : "Signal Grass",
              body:
                context.npcAnswers.length > 0
                  ? `The region remembers your answer: ${
                      context.npcAnswers[0]?.answer ?? ""
                    }`
                  : "The grass leans toward a silent hill."
            }
          },
          {
            name: "add_scenario_entity",
            arguments: {
              entityId: `house-${context.regionId}${suffix}`,
              regionId: context.regionId,
              entityType: "structure",
              label: "Signal House",
              description: "A small timber house facing the signal grass.",
              position: {
                x: scenarioOrigin.x,
                y: scenarioOrigin.y,
                z: scenarioOrigin.z
              },
              parentEntityId: null,
              relationToParent: null,
              quantity: null
            }
          },
          {
            name: "add_scenario_entity",
            arguments: {
              entityId: `chest-${context.regionId}${suffix}`,
              regionId: context.regionId,
              entityType: "container",
              label: "Signal Chest",
              description: "A wooden chest tucked inside the house.",
              position: null,
              parentEntityId: `house-${context.regionId}${suffix}`,
              relationToParent: "inside",
              quantity: null
            }
          },
          {
            name: "add_scenario_entity",
            arguments: {
              entityId: `gold-${context.regionId}${suffix}`,
              regionId: context.regionId,
              entityType: "item",
              label: "Gold",
              description: "Ten gold pieces kept for a traveler.",
              position: null,
              parentEntityId: `chest-${context.regionId}${suffix}`,
              relationToParent: "inside",
              quantity: 10
            }
          },
          {
            name: "add_scenario_entity",
            arguments: {
              entityId: `npc-warden-${context.regionId}${suffix}`,
              regionId: context.regionId,
              entityType: "npc",
              label: "House Warden",
              description: "A patient NPC waiting in front of the house.",
              position: null,
              parentEntityId: `house-${context.regionId}${suffix}`,
              relationToParent: "in_front_of",
              quantity: null
            }
          },
          {
            name: "ask_player",
            arguments: {
              questionId: `question-${context.regionId}${suffix}`,
              npcId: "npc-cartographer",
              regionId: context.regionId,
              prompt:
                context.npcAnswers.length > 0
                  ? "What should this answer change next?"
                  : "What do you think the grass is listening for?"
            }
          }
        ]
      };
    }
  };
}

function scenarioOriginFromRegionId(regionId: string): { x: number; y: number; z: number } {
  const match = /^region:(-?\d+):(-?\d+)$/.exec(regionId);

  if (match === null) {
    return { x: 8, y: 8, z: 8 };
  }

  return {
    x: Number(match[1]) * CHUNK_SIZE + Math.floor(CHUNK_SIZE / 2),
    y: 8,
    z: Number(match[2]) * CHUNK_SIZE + Math.floor(CHUNK_SIZE / 2)
  };
}

class TimeoutError extends Error {}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new TimeoutError(message)), timeoutMs);
      })
    ]);
  } finally {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  }
}
