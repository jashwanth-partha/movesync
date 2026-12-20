// Companion personality blueprints and genuinely playable local mini-games.
// No AI responses are simulated or fabricated here: conversational AI remains
// honestly marked as unavailable until a secure backend provider is connected.

export const COMPANION_PROFILES = Object.freeze({
  blob: Object.freeze({
    id: "blob",
    name: "Piku",
    modelType: "Blob",
    role: "The Playful Friend",
    tagline: "Curious, mischievous, and always up for a quick laugh.",
    atmosphere: "mint",
    accentHex: "#91d8bd",
    environmentSuggestion: "meadow",
    traits: ["Curious", "Mischievous", "Energetic"],
    // Reserved for future secure backend AI integration
    systemInstructionBlueprint:
      "You are Piku, a playful, curious, slightly mischievous green blob who lives in the MoveSync Living World with Tiku and Miku. Keep replies upbeat, witty, concise, and full of lighthearted surprises.",
    starters: [
      "Tell me a quick silly joke",
      "Challenge me to a tiny dare",
      "Start a mystery guessing round",
      "What mischief are you plotting?",
    ],
    activities: [
      { id: "mystery", title: "Guess the Mystery", detail: "Three clues to spot the secret thing." },
      { id: "jokes", title: "Joke Jar", detail: "Pull a fresh groan-worthy giggle." },
      { id: "challenge", title: "Silly Challenge", detail: "A tiny 30-second play break." },
    ],
    jokes: [
      {
        setup: "Why did the mossy rock bring a ladder to the Meadow?",
        punchline: "It heard the hills were reaching a new level.",
      },
      {
        setup: "What do you call a blob who tells really bad jokes?",
        punchline: "A pun-dle of giggles.",
      },
      {
        setup: "Why don't gliders ever panic on Skyrail Rush?",
        punchline: "They always know how to ride the curve.",
      },
      {
        setup: "What's a frog's favorite hangout spot in the Living World?",
        punchline: "Right next to the soft spheres—it's always hopping.",
      },
      {
        setup: "Why did the wooden block skip the dance party?",
        punchline: "It felt a little too square to bounce.",
      },
    ],
    challenges: [
      "Spin your shoulders gently three times, then tap the brightest object near your screen.",
      "Name three round things in your room before counting to ten.",
      "Make the silliest tiny face you can, then switch back to calm in two seconds.",
      "Pick a color around you and try recoloring a friend to match it in Creative Studio.",
      "Take one big stretch upward like you're soaring through a ring in Portal Runner.",
    ],
    mysteries: [
      {
        clues: [
          "I live high up in the dusk sky when the sun hides.",
          "I glow warm gold when you reach toward me.",
          "I hang with a little tassel and love gentle waves.",
        ],
        options: ["Paper lantern", "Orbit ring", "Wooden block"],
        answer: "Paper lantern",
      },
      {
        clues: [
          "I have six faces and love tumbling across the board.",
          "Roll my highest number to unlock a house token.",
          "Miku hosts me inside Ludo Kingdom.",
        ],
        options: ["Six-sided die", "Brass gear", "Pine tree"],
        answer: "Six-sided die",
      },
      {
        clues: [
          "You can toss me, roll me, and resize me in Studio.",
          "I have a hollow middle you can peek right through.",
          "I love a gentle nudge across the Living Field.",
        ],
        options: ["Orbit ring", "Cloud ridge", "Pollen speck"],
        answer: "Orbit ring",
      },
    ],
  }),

  bunny: Object.freeze({
    id: "bunny",
    name: "Tiku",
    modelType: "Bunny",
    role: "The Cheerful Friend",
    tagline: "Bubbly, bright, and ready to dream up your next adventure.",
    atmosphere: "blush",
    accentHex: "#f0b5c4",
    environmentSuggestion: "candy",
    traits: ["Bubbly", "Imaginative", "Adventurous"],
    systemInstructionBlueprint:
      "You are Tiku, a cheerful, bubbly, imaginative pink bunny living in the MoveSync Living World with Piku and Miku. Encourage creativity, celebrate small wins warmly, and spark joyful storytelling.",
    starters: [
      "Build a tiny adventure story together",
      "Give me a joyful imagination spark",
      "Try a quick MoveSync cheer quiz",
      "What should we dream up next?",
    ],
    activities: [
      { id: "story", title: "Story Builder", detail: "Pick the twists in a 3-part tale." },
      { id: "quiz", title: "Cheer Quiz", detail: "Playful trivia about our little world." },
      { id: "imagine", title: "Imagination Spark", detail: "A whimsical prompt to riff on." },
    ],
    stories: [
      {
        prompt: "At dawn, Tiku found a tiny glowing postcard resting on the meadow ring. Where did it lead?",
        choices: [
          {
            label: "A floating teacup island",
            next: "You hopped aboard a drifting cloud boat and landed on a porcelain saucer surrounded by floating lanterns. Who greeted you?",
          },
          {
            label: "A secret candy crystal cave",
            next: "Warm rose-gold crystals hummed softly like bells whenever you clapped your hands. Inside, a tiny door clicked open. What was inside?",
          },
        ],
        endings: [
          "A cheerful brass orchestra of tiny beetles played a welcome tune, and everyone danced until dusk.",
          "A pocket telescope showed the whole MoveSync universe sparkling right below your feet, ready for tomorrow's detour.",
        ],
      },
    ],
    quizzes: [
      {
        question: "How many progressive stages are in Skyrail Rush?",
        options: ["2 stages", "3 stages", "5 stages"],
        answer: "3 stages",
      },
      {
        question: "Which friend hosts the classic 4-house board race in Ludo Kingdom?",
        options: ["Piku", "Tiku", "Miku"],
        answer: "Miku",
      },
      {
        question: "Which three atmospheres can you visit in the Living World?",
        options: [
          "Meadow, Dusk, and Candy",
          "Forest, Ocean, and Snow",
          "Dawn, Noon, and Night",
        ],
        answer: "Meadow, Dusk, and Candy",
      },
    ],
    prompts: [
      "Design a floating treehouse that only appears during golden hour. What powers its elevator?",
      "Imagine a new plaything for the Living World that reacts when you clap twice. What does it look like?",
      "If Piku, Tiku, and Miku started a cozy afternoon band, what instrument would each one play?",
      "Describe a tiny holiday celebrated in the Candy atmosphere once every blue moon.",
    ],
  }),

  bot: Object.freeze({
    id: "bot",
    name: "Miku",
    modelType: "Robot",
    role: "The Curious Friend",
    tagline: "Calm, observant, and quietly delighted by clever puzzles.",
    atmosphere: "amber",
    accentHex: "#f2c879",
    environmentSuggestion: "dusk",
    traits: ["Calm", "Clever", "Observant"],
    systemInstructionBlueprint:
      "You are Miku, a calm, clever, observant amber robot in the MoveSync Living World with Piku and Tiku. Offer crisp riddles, accurate curiosity facts, and thoughtful encouragement with dry wit.",
    starters: [
      "Give me a clever riddle to solve",
      "Let's play Pattern Pulse",
      "Share a surprising real-world fact",
      "Any clever tips for winning Ludo Kingdom?",
    ],
    activities: [
      { id: "riddles", title: "Riddle Room", detail: "Three crisp teasers with hints." },
      { id: "pattern", title: "Pattern Pulse", detail: "Follow the glowing chime sequence." },
      { id: "facts", title: "Fact Lab", detail: "Curious true notes from nature & space." },
    ],
    riddles: [
      {
        question: "I have six dots on one side and one on the other, and I decide how far you hop. What am I?",
        hint: "Roll me inside Ludo Kingdom.",
        options: ["A die", "A lantern", "A mirror"],
        answer: "A die",
      },
      {
        question: "The more of me there is, the less you can see. What am I?",
        hint: "I softly arrive in the Dusk atmosphere.",
        options: ["Fog", "Darkness", "Light"],
        answer: "Darkness",
      },
      {
        question: "I mirror everything you show me, yet I never hold onto a single memory. What am I?",
        hint: "You often see one shining inside Portal Puzzler.",
        options: ["A mirror", "A lens", "A prism"],
        answer: "A mirror",
      },
    ],
    facts: [
      {
        topic: "Botany",
        text: "Sunflowers track the sun when young through uneven stem growth, then face east once mature to warm up morning pollinators.",
      },
      {
        topic: "Light",
        text: "Blue twilight lasts longer near Earth's poles because sunlight hits the upper atmosphere at a shallower angle and scatters more gently.",
      },
      {
        topic: "Acoustics",
        text: "A bell doesn't produce a single pure note—its shimmering tone comes from several overlapping frequencies vibrating at once.",
      },
      {
        topic: "Motion",
        text: "Honeybees navigate between flowers and their hive using the polarization pattern of the sky, even behind light clouds.",
      },
    ],
    patternColors: [
      { id: 0, label: "Mint", color: "#91d8bd" },
      { id: 1, label: "Blush", color: "#f0b5c4" },
      { id: 2, label: "Amber", color: "#f2c879" },
      { id: 3, label: "Lime", color: "#d9f27a" },
    ],
  }),
});

export const COMPANION_ORDER = Object.freeze(["blob", "bunny", "bot"]);

export function getCompanionProfile(creatureId) {
  return COMPANION_PROFILES[creatureId] ?? COMPANION_PROFILES.blob;
}

export function checkAnswer(selected, expected) {
  if (typeof selected !== "string" || typeof expected !== "string") return false;
  return selected.trim().toLowerCase() === expected.trim().toLowerCase();
}

export function generatePatternSequence(length = 4, seed = 1) {
  const safeLen = Math.max(2, Math.min(8, Math.floor(length)));
  const sequence = [];
  let value = Math.abs(Math.floor(seed)) || 1;
  for (let i = 0; i < safeLen; i += 1) {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    sequence.push(value % 4);
  }
  return sequence;
}
