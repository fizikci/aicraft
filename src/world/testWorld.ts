export interface Region {
  name: string;
  theme: string;
}

export interface PlayerQuestionInput {
  questionId: string;
  npcId: string;
  regionId: string;
  prompt: string;
}

export interface PlayerAnswerInput {
  questionId: string;
  answer: string;
}

export interface AiLogEntry {
  toolName: string;
  ok: boolean;
  errorCode?: string;
}

export interface TestWorld {
  aiLog: AiLogEntry[];
  getRegion(regionId: string): Region | undefined;
  askPlayer(input: PlayerQuestionInput): void;
  answerNpcQuestion(input: PlayerAnswerInput): void;
}

export function createTestWorld(): TestWorld {
  throw new Error("createTestWorld is not implemented yet");
}
