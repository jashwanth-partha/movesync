export const CHALLENGES = [
  {
    id: "right-hand-raise",
    number: 1,
    name: "Right Hand Raise",
    shortName: "Right hand raise",
    instruction: "Raise your RIGHT hand into the target.",
    hand: "right",
    type: "raise",
  },
  {
    id: "left-hand-raise",
    number: 2,
    name: "Left Hand Raise",
    shortName: "Left hand raise",
    instruction: "Raise your LEFT hand into the target.",
    hand: "left",
    type: "raise",
  },
  {
    id: "both-hands-raise",
    number: 3,
    name: "Both Hands Raise",
    shortName: "Both hands raise",
    instruction: "Raise BOTH hands into their targets.",
    hand: "both",
    type: "raise",
  },
  {
    id: "right-hand-target",
    number: 4,
    name: "Right Hand Target",
    shortName: "Right hand target",
    instruction: "Move your RIGHT hand to the target.",
    hand: "right",
    type: "target",
  },
  {
    id: "left-hand-target",
    number: 5,
    name: "Left Hand Target",
    shortName: "Left hand target",
    instruction: "Move your LEFT hand to the target.",
    hand: "left",
    type: "target",
  },
];

export const ACTIVE_CHALLENGES = CHALLENGES.slice(0, 1);
