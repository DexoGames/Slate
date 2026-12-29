import type { Kind } from "../engine/types";

/**
 * Scene names. The letter is what the scene is for:
 * c = the crowd loves it, a = the critics do, b = both, if you can pull it off,
 * n = a plain scene that rarely goes wrong.
 */
export type Lean = "c" | "a" | "b" | "n";

export const SCENES: Record<Kind, readonly (readonly [string, Lean])[]> = {
  action: [
    ["The rooftop chase", "c"], ["Everything explodes", "c"], ["The car that can't stop", "c"],
    ["One against twenty", "c"], ["The getaway", "c"],
    ["A fight nobody wins", "a"], ["The last punch, in silence", "a"], ["Running, for four minutes", "a"],
    ["The fight in one take", "b"], ["The duel in the rain", "b"], ["The train sequence", "b"],
    ["A scuffle outside", "n"], ["The quick escape", "n"], ["A door gets kicked in", "n"],
  ],
  laughs: [
    ["The wedding goes wrong", "c"], ["The wrong trousers moment", "c"], ["Dinner with the in-laws", "c"],
    ["The dog steals the scene", "c"], ["The terrible dance", "c"],
    ["The joke that hurts", "a"], ["Laughing at a funeral", "a"], ["A clown, alone", "a"],
    ["The argument that gets funnier", "b"], ["The speech falls apart", "b"], ["Ten people in one lift", "b"],
    ["The awkward hello", "n"], ["Office banter", "n"], ["A small misunderstanding", "n"],
  ],
  heart: [
    ["The big kiss", "c"], ["The airport run", "c"], ["The reunion", "c"],
    ["The dog comes home", "c"], ["The first dance", "c"],
    ["The goodbye on the platform", "a"], ["Two people, not talking", "a"], ["A letter, read aloud", "a"],
    ["The hospital scene", "b"], ["The kiss that shouldn't happen", "b"], ["Forgiving Dad", "b"],
    ["Breakfast together", "n"], ["A walk home", "n"], ["The old photograph", "n"],
  ],
  suspense: [
    ["It's behind the door", "c"], ["The call from inside", "c"], ["Don't go down there", "c"],
    ["The countdown", "c"], ["The jump scare", "c"],
    ["The empty corridor", "a"], ["He already knows", "a"], ["Nothing happens, terribly", "a"],
    ["The interrogation", "b"], ["The twist", "b"], ["The dinner where everyone lies", "b"],
    ["A strange noise", "n"], ["The missing key", "n"], ["Someone was here", "n"],
  ],
  spectacle: [
    ["The city falls", "c"], ["The giant thing arrives", "c"], ["The big number", "c"],
    ["The parade", "c"], ["The storm hits", "c"],
    ["The desert at dawn", "a"], ["The burning field", "a"], ["The dream", "a"],
    ["The crowd of a thousand", "b"], ["The sea opens", "b"], ["The flight over the valley", "b"],
    ["Establishing shot, with birds", "n"], ["The market street", "n"], ["Fireworks", "n"],
  ],
  drama: [
    ["The courtroom speech", "c"], ["The big secret comes out", "c"], ["The slap", "c"],
    ["Standing up to the boss", "c"], ["The will is read", "c"],
    ["The long silence", "a"], ["Mother at the window", "a"], ["The confession", "a"],
    ["The ten-minute argument", "b"], ["The speech at the grave", "b"], ["The breakdown", "b"],
    ["A chat in the kitchen", "n"], ["Bad news by phone", "n"], ["The drive home", "n"],
  ],
};

export const KIND_LABELS: Record<Kind, string> = {
  action: "Action",
  laughs: "Laughs",
  heart: "Heart",
  suspense: "Suspense",
  spectacle: "Spectacle",
  drama: "Drama",
};

export const KINDS = Object.keys(KIND_LABELS) as Kind[];

/** what a good day for each kind of scene looks like */
export const DAY_TEXT: Record<Kind, string> = {
  action: "The stunt team is on form",
  laughs: "Everyone's in a silly mood",
  heart: "Beautiful golden light",
  suspense: "Thick fog, no wind",
  spectacle: "Clear skies and every extra turned up",
  drama: "A quiet, focused set",
};
