import { describe, expect, it, vi } from "vitest";

import { createOpenAiProvider } from "@/ai/openAiProvider";

describe("OpenAI provider", () => {
  it("calls the Responses API with tool definitions and returns parsed tool calls", async () => {
    let capturedBody = "";
    const fetch = vi.fn(async (_input: string, init: { body: string }) => {
      capturedBody = init.body;

      return {
        ok: true,
        status: 200,
        statusText: "OK",
        text: async () =>
          JSON.stringify({
            output: [
              {
                type: "function_call",
                name: "tag_region",
                arguments: JSON.stringify({
                  regionId: "region:0:0",
                  name: "Glass Meadow",
                  theme: "quiet refraction"
                })
              }
            ]
          })
      };
    });
    const provider = createOpenAiProvider({
      apiKey: "test-key",
      model: "gpt-test",
      baseUrl: "https://example.test/v1/",
      fetch
    });

    const result = await provider.generate({
      regionId: "region:0:0",
      worldFacts: [],
      loreEntries: [],
      scenarioEntities: [],
      npcAnswers: []
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://example.test/v1/responses",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-key",
          "Content-Type": "application/json"
        })
      })
    );
    const requestBody = JSON.parse(capturedBody) as {
      model: string;
      tools: Array<{ name: string; type: string }>;
      tool_choice: string;
      store: boolean;
    };

    expect(requestBody).toMatchObject({
      model: "gpt-test",
      tool_choice: "required",
      store: false
    });
    expect(requestBody.tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "function", name: "tag_region" }),
        expect.objectContaining({ type: "function", name: "ask_player" }),
        expect.objectContaining({
          type: "function",
          name: "remember_world_fact"
        }),
        expect.objectContaining({ type: "function", name: "write_lore" }),
        expect.objectContaining({
          type: "function",
          name: "add_scenario_entity"
        })
      ])
    );
    expect(result).toEqual({
      toolCalls: [
        {
          name: "tag_region",
          arguments: {
            regionId: "region:0:0",
            name: "Glass Meadow",
            theme: "quiet refraction"
          }
        }
      ]
    });
  });

  it("reports malformed function calls without dropping valid calls", async () => {
    const provider = createOpenAiProvider({
      apiKey: "test-key",
      model: "gpt-test",
      fetch: async () => ({
        ok: true,
        status: 200,
        statusText: "OK",
        text: async () =>
          JSON.stringify({
            output: [
              {
                type: "function_call",
                name: "write_lore",
                arguments: "{not-json"
              },
              {
                type: "function_call",
                name: "ask_player",
                arguments: JSON.stringify({
                  questionId: "q1",
                  npcId: "npc1",
                  regionId: "region:0:0",
                  prompt: "What changed here?"
                })
              }
            ]
          })
      })
    });

    await expect(
      provider.generate({
        regionId: "region:0:0",
        worldFacts: [],
        loreEntries: [],
        scenarioEntities: [],
        npcAnswers: []
      })
    ).resolves.toEqual({
      malformedToolCalls: [
        {
          name: "write_lore",
          reason: "Function call arguments are not valid JSON"
        }
      ],
      toolCalls: [
        {
          name: "ask_player",
          arguments: {
            questionId: "q1",
            npcId: "npc1",
            regionId: "region:0:0",
            prompt: "What changed here?"
          }
        }
      ]
    });
  });

  it("throws a concise error when the Responses API rejects the request", async () => {
    const provider = createOpenAiProvider({
      apiKey: "test-key",
      model: "gpt-test",
      fetch: async () => ({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        text: async () => JSON.stringify({ error: { message: "bad key" } })
      })
    });

    await expect(
      provider.generate({
        regionId: "region:0:0",
        worldFacts: [],
        loreEntries: [],
        scenarioEntities: [],
        npcAnswers: []
      })
    ).rejects.toThrow(
      "OpenAI Responses API request failed: 401 Unauthorized"
    );
  });
});
