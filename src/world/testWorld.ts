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

export interface AnsweredNpcQuestion {
  questionId: string;
  npcId: string;
  regionId: string;
  prompt: string;
  answer: string;
}

export interface WorldFact {
  factId: string;
  regionId: string;
  text: string;
}

export interface LoreEntry {
  loreId: string;
  regionId: string;
  title: string;
  body: string;
}

export interface AiLogEntry {
  toolName: string;
  ok: boolean;
  errorCode?: string;
}

export interface TestWorld {
  aiLog: AiLogEntry[];
  getRegion(regionId: string): Region | undefined;
  tagRegion(regionId: string, region: Region): void;
  askPlayer(input: PlayerQuestionInput): void;
  getPendingQuestion(questionId: string): PlayerQuestionInput | undefined;
  getPendingQuestions(regionId: string): PlayerQuestionInput[];
  answerNpcQuestion(input: PlayerAnswerInput): void;
  getAnsweredNpcQuestions(regionId: string): AnsweredNpcQuestion[];
  rememberWorldFact(fact: WorldFact): void;
  getWorldFacts(regionId: string): WorldFact[];
  writeLore(entry: LoreEntry): void;
  getLoreEntries(regionId: string): LoreEntry[];
}

export function createTestWorld(): TestWorld {
  const regions = new Map<string, Region>();
  const questions = new Map<string, PlayerQuestionInput>();
  const answers = new Map<string, string>();
  const worldFacts = new Map<string, WorldFact>();
  const loreEntries = new Map<string, LoreEntry>();

  return {
    aiLog: [],

    getRegion(regionId: string): Region | undefined {
      return regions.get(regionId);
    },

    tagRegion(regionId: string, region: Region): void {
      regions.set(regionId, region);
    },

    askPlayer(input: PlayerQuestionInput): void {
      questions.set(input.questionId, input);
    },

    getPendingQuestion(questionId: string): PlayerQuestionInput | undefined {
      if (answers.has(questionId)) {
        return undefined;
      }

      return questions.get(questionId);
    },

    getPendingQuestions(regionId: string): PlayerQuestionInput[] {
      return Array.from(questions.values()).filter(
        (question) =>
          question.regionId === regionId && !answers.has(question.questionId)
      );
    },

    answerNpcQuestion(input: PlayerAnswerInput): void {
      if (!questions.has(input.questionId)) {
        throw new Error(`Unknown NPC question: ${input.questionId}`);
      }

      answers.set(input.questionId, input.answer);
    },

    getAnsweredNpcQuestions(regionId: string): AnsweredNpcQuestion[] {
      return Array.from(answers.entries()).flatMap(([questionId, answer]) => {
        const question = questions.get(questionId);

        if (question === undefined || question.regionId !== regionId) {
          return [];
        }

        return [
          {
            questionId,
            npcId: question.npcId,
            regionId: question.regionId,
            prompt: question.prompt,
            answer
          }
        ];
      });
    },

    rememberWorldFact(fact: WorldFact): void {
      worldFacts.set(fact.factId, fact);
    },

    getWorldFacts(regionId: string): WorldFact[] {
      return Array.from(worldFacts.values()).filter(
        (fact) => fact.regionId === regionId
      );
    },

    writeLore(entry: LoreEntry): void {
      loreEntries.set(entry.loreId, entry);
    },

    getLoreEntries(regionId: string): LoreEntry[] {
      return Array.from(loreEntries.values()).filter(
        (entry) => entry.regionId === regionId
      );
    }
  };
}
