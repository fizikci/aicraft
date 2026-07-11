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

export type ScenarioEntityType =
  | "structure"
  | "container"
  | "item"
  | "npc"
  | "landmark";

export type ScenarioEntityRelation =
  | "inside"
  | "in_front_of"
  | "on_top_of"
  | "near";

export interface ScenarioEntityPosition {
  x: number;
  y: number;
  z: number;
}

export interface ScenarioEntity {
  entityId: string;
  regionId: string;
  entityType: ScenarioEntityType;
  label: string;
  description: string;
  position?: ScenarioEntityPosition;
  parentEntityId?: string;
  relationToParent?: ScenarioEntityRelation;
  quantity?: number;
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
  addScenarioEntity(entity: ScenarioEntity): void;
  getScenarioEntity(entityId: string): ScenarioEntity | undefined;
  getScenarioEntities(regionId: string): ScenarioEntity[];
}

export function createTestWorld(): TestWorld {
  const regions = new Map<string, Region>();
  const questions = new Map<string, PlayerQuestionInput>();
  const answers = new Map<string, string>();
  const worldFacts = new Map<string, WorldFact>();
  const loreEntries = new Map<string, LoreEntry>();
  const scenarioEntities = new Map<string, ScenarioEntity>();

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
    },

    addScenarioEntity(entity: ScenarioEntity): void {
      if (
        entity.parentEntityId !== undefined &&
        !scenarioEntities.has(entity.parentEntityId)
      ) {
        throw new Error(`Unknown parent scenario entity: ${entity.parentEntityId}`);
      }

      scenarioEntities.set(entity.entityId, entity);
    },

    getScenarioEntity(entityId: string): ScenarioEntity | undefined {
      return scenarioEntities.get(entityId);
    },

    getScenarioEntities(regionId: string): ScenarioEntity[] {
      return Array.from(scenarioEntities.values()).filter(
        (entity) => entity.regionId === regionId
      );
    }
  };
}
