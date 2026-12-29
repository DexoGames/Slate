import type { Kind } from "../engine/types";

export const TAGLINES: Record<Kind, readonly string[]> = {
  action: ["No brakes. No plan.", "Some doors open outwards.", "He brought a spoon.", "They made it personal. Then louder.", "Run now. Ask later."],
  laughs: ["It was a lovely day until lunch.", "Everyone's invited. Unfortunately.", "What could possibly go right?", "She lied about the cake.", "A comedy, probably."],
  heart: ["Some people are worth the train fare.", "She kept the ticket.", "Love, eventually.", "It was always the neighbour.", "Bring someone. Or don't."],
  suspense: ["Lock the other door.", "You've already met him.", "It knows you're reading this.", "Nobody remembers the fifth guest.", "Count the chairs."],
  spectacle: ["You will need a bigger screen.", "The sky had other ideas.", "Look up.", "Four thousand extras. One bathroom.", "See it from near the front."],
  drama: ["Some things are better left in the will.", "Everybody came home. Nobody spoke.", "It was never about the piano.", "Forgive the living first.", "One house. Three keys."],
};
