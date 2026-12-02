import { Player } from "@/data/players";
import { countryName } from "@/lib/countries";

export type TriviaQuestionType = "team" | "nationality" | "role" | "majors";

export interface TriviaQuestion {
  type: TriviaQuestionType;
  playerName: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function distinctDistractors(correct: string, pool: string[], count: number): string[] {
  const candidates = [...new Set(pool.filter((v) => v !== correct))];
  return shuffle(candidates).slice(0, count);
}

function buildOptions(correct: string, distractors: string[]): { options: string[]; correctIndex: number } {
  const options = shuffle([correct, ...distractors]);
  return { options, correctIndex: options.indexOf(correct) };
}

function buildQuestion(player: Player, pool: Player[]): TriviaQuestion {
  const types: TriviaQuestionType[] = ["team", "nationality", "role", "majors"];
  const type = types[Math.floor(Math.random() * types.length)];

  if (type === "team") {
    const allTeams = pool.map((p) => p.team);
    const distractors = distinctDistractors(player.team, allTeams, 3);
    const { options, correctIndex } = buildOptions(player.team, distractors);
    return { type, playerName: player.name, prompt: `What team does ${player.name} play for?`, options, correctIndex };
  }

  if (type === "nationality") {
    const correct = countryName(player.nationality);
    const allNats = pool.map((p) => countryName(p.nationality));
    const distractors = distinctDistractors(correct, allNats, 3);
    const { options, correctIndex } = buildOptions(correct, distractors);
    return { type, playerName: player.name, prompt: `What is ${player.name}'s nationality?`, options, correctIndex };
  }

  if (type === "role") {
    const allRoles: Player["role"][] = ["Rifler", "AWPer", "IGL", "Support"];
    const distractors = allRoles.filter((r) => r !== player.role);
    const { options, correctIndex } = buildOptions(player.role, distractors);
    return { type, playerName: player.name, prompt: `What is ${player.name}'s role?`, options, correctIndex };
  }

  // majors
  const correct = String(player.majorAppearances);
  const allMajors = pool.map((p) => String(p.majorAppearances));
  const distractors = distinctDistractors(correct, allMajors, 3);
  // Guard against too few distinct alternate values in the pool (unlikely
  // with 300+ players, but numeric values can collide more than names do).
  let offset = 1;
  while (distractors.length < 3) {
    const candidate = String(Math.max(0, player.majorAppearances + offset));
    if (candidate !== correct && !distractors.includes(candidate)) distractors.push(candidate);
    offset = offset > 0 ? -offset : -offset + 1;
  }
  const { options, correctIndex } = buildOptions(correct, distractors);
  return {
    type,
    playerName: player.name,
    prompt: `How many major appearances does ${player.name} have?`,
    options,
    correctIndex,
  };
}

export function generateQuiz(pool: Player[], questionCount = 10): TriviaQuestion[] {
  const subjects = shuffle(pool).slice(0, questionCount);
  return subjects.map((p) => buildQuestion(p, pool));
}
