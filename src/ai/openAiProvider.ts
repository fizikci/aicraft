import type {
  AiDirectorContext,
  AiProvider,
  AiProviderResponse,
  MalformedToolCall
} from "./aiDirector";
import type { ToolCall } from "./toolRegistry";

export interface OpenAiProviderOptions {
  apiKey: string;
  model: string;
  fetch?: FetchLike;
  baseUrl?: string;
}

type FetchLike = (
  input: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
  }
) => Promise<{
  ok: boolean;
  status: number;
  statusText: string;
  text(): Promise<string>;
}>;

interface OpenAiResponseBody {
  output?: unknown;
}

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export function createOpenAiProvider(options: OpenAiProviderOptions): AiProvider {
  const fetchImplementation = options.fetch ?? globalThis.fetch;

  if (fetchImplementation === undefined) {
    throw new Error("OpenAI provider requires a fetch implementation");
  }

  return {
    async generate(context) {
      const response = await fetchImplementation(`${baseUrl(options)}/responses`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: options.model,
          instructions: systemInstructions(),
          input: userInput(context),
          tools: OPENAI_TOOLS,
          tool_choice: "required",
          store: false
        })
      });

      const bodyText = await response.text();

      if (!response.ok) {
        throw new Error(
          `OpenAI Responses API request failed: ${response.status} ${response.statusText}`
        );
      }

      return parseOpenAiResponse(bodyText);
    }
  };
}

function parseOpenAiResponse(bodyText: string): AiProviderResponse {
  let body: OpenAiResponseBody;

  try {
    body = JSON.parse(bodyText) as OpenAiResponseBody;
  } catch {
    throw new Error("OpenAI Responses API returned invalid JSON");
  }

  const output = Array.isArray(body.output) ? body.output : [];
  const toolCalls: ToolCall[] = [];
  const malformedToolCalls: MalformedToolCall[] = [];

  for (const item of output) {
    if (!isRecord(item) || item.type !== "function_call") {
      continue;
    }

    const name = typeof item.name === "string" ? item.name : undefined;

    if (name === undefined || typeof item.arguments !== "string") {
      malformedToolCalls.push({
        ...(name === undefined ? {} : { name }),
        reason: "Function call is missing a string name or arguments field"
      });
      continue;
    }

    try {
      toolCalls.push({
        name,
        arguments: JSON.parse(item.arguments) as unknown
      });
    } catch {
      malformedToolCalls.push({
        name,
        reason: "Function call arguments are not valid JSON"
      });
    }
  }

  return {
    toolCalls,
    ...(malformedToolCalls.length === 0 ? {} : { malformedToolCalls })
  };
}

function baseUrl(options: OpenAiProviderOptions): string {
  return (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
}

function systemInstructions(): string {
  return [
    "You are the AICraft AI Director.",
    "Create compact region enrichment for a voxel exploration prototype.",
    "Use only the provided tools.",
    "Do not describe raw block-by-block terrain.",
    "Use add_scenario_entity for requested scenario objects such as houses, chests, gold, and NPCs.",
    "Give every scenario entity a stable entityId and use parentEntityId plus relationToParent when one entity refers to another.",
    "Keep names, lore, and questions short enough for in-game UI."
  ].join(" ");
}

function userInput(context: AiDirectorContext): string {
  return JSON.stringify({
    task: "Enrich this region with bounded tool calls.",
    regionId: context.regionId,
    existingWorldFacts: context.worldFacts,
    existingLoreEntries: context.loreEntries,
    existingScenarioEntities: context.scenarioEntities,
    answeredNpcQuestions: context.npcAnswers
  });
}

const OPENAI_TOOLS = [
  {
    type: "function",
    name: "tag_region",
    description: "Assign a stable name and theme to a region.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        regionId: { type: "string" },
        name: { type: "string" },
        theme: { type: "string" }
      },
      required: ["regionId", "name", "theme"]
    }
  },
  {
    type: "function",
    name: "ask_player",
    description: "Let an NPC ask the player a short question.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        questionId: { type: "string", minLength: 1, maxLength: 120 },
        npcId: { type: "string", minLength: 1, maxLength: 120 },
        regionId: { type: "string", minLength: 1, maxLength: 120 },
        prompt: { type: "string", minLength: 1, maxLength: 280 }
      },
      required: ["questionId", "npcId", "regionId", "prompt"]
    }
  },
  {
    type: "function",
    name: "remember_world_fact",
    description: "Store durable world lore for future AI context.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        factId: { type: "string", minLength: 1, maxLength: 120 },
        regionId: { type: "string", minLength: 1, maxLength: 120 },
        text: { type: "string", minLength: 1, maxLength: 500 }
      },
      required: ["factId", "regionId", "text"]
    }
  },
  {
    type: "function",
    name: "write_lore",
    description: "Create short inspectable lore attached to a region.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        loreId: { type: "string", minLength: 1, maxLength: 120 },
        regionId: { type: "string", minLength: 1, maxLength: 120 },
        title: { type: "string", minLength: 1, maxLength: 120 },
        body: { type: "string", minLength: 1, maxLength: 1000 }
      },
      required: ["loreId", "regionId", "title", "body"]
    }
  },
  {
    type: "function",
    name: "add_scenario_entity",
    description:
      "Add a durable scenario object, NPC, structure, or contained item with a stable ID for later references.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        entityId: { type: "string", minLength: 1, maxLength: 120 },
        regionId: { type: "string", minLength: 1, maxLength: 120 },
        entityType: {
          type: "string",
          enum: ["structure", "container", "item", "npc", "landmark"]
        },
        label: { type: "string", minLength: 1, maxLength: 120 },
        description: { type: "string", minLength: 1, maxLength: 500 },
        position: {
          anyOf: [
            {
              type: "object",
              additionalProperties: false,
              properties: {
                x: { type: "integer" },
                y: { type: "integer" },
                z: { type: "integer" }
              },
              required: ["x", "y", "z"]
            },
            { type: "null" }
          ]
        },
        parentEntityId: {
          anyOf: [
            { type: "string", minLength: 1, maxLength: 120 },
            { type: "null" }
          ]
        },
        relationToParent: {
          anyOf: [
            {
              type: "string",
              enum: ["inside", "in_front_of", "on_top_of", "near"]
            },
            { type: "null" }
          ]
        },
        quantity: {
          anyOf: [
            { type: "integer", minimum: 1, maximum: 1000000 },
            { type: "null" }
          ]
        }
      },
      required: [
        "entityId",
        "regionId",
        "entityType",
        "label",
        "description",
        "position",
        "parentEntityId",
        "relationToParent",
        "quantity"
      ]
    }
  }
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}
