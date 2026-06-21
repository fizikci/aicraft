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
  register<TInput>(_definition: ToolDefinition<TInput>): void {
    throw new Error("ToolRegistry.register is not implemented yet");
  }

  async call(_toolCall: ToolCall): Promise<ToolResult> {
    throw new Error("ToolRegistry.call is not implemented yet");
  }
}
