import type { z } from "zod";

export interface ToolCall {
  name: string;
  arguments: unknown;
}

export interface ToolSuccess {
  ok: true;
  value: unknown;
}

export interface ToolFailure {
  ok: false;
  error: {
    code: "UNKNOWN_TOOL" | "INVALID_ARGUMENTS" | "HANDLER_ERROR";
    message: string;
  };
}

export type ToolResult = ToolSuccess | ToolFailure;

export interface ToolDefinition<TInput = unknown> {
  name: string;
  description: string;
  schema: z.ZodType<TInput>;
  handler(input: TInput): Promise<unknown> | unknown;
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register<TInput>(definition: ToolDefinition<TInput>): void {
    this.tools.set(definition.name, definition as ToolDefinition);
  }

  async call(toolCall: ToolCall): Promise<ToolResult> {
    const tool = this.tools.get(toolCall.name);

    if (tool === undefined) {
      return {
        ok: false,
        error: {
          code: "UNKNOWN_TOOL",
          message: `Unknown tool: ${toolCall.name}`
        }
      };
    }

    const parsed = tool.schema.safeParse(toolCall.arguments);

    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: "INVALID_ARGUMENTS",
          message: parsed.error.message
        }
      };
    }

    try {
      return {
        ok: true,
        value: await tool.handler(parsed.data)
      };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: "HANDLER_ERROR",
          message: error instanceof Error ? error.message : "Tool handler failed"
        }
      };
    }
  }
}
