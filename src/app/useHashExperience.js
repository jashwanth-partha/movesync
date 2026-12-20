import { useCallback, useEffect, useRef, useState } from "react";

export const EXPERIENCE_IDS = [
  "home",
  "world",
  "games",
  "gestures",
  "studio",
  "companion",
];

export function getExperienceFromHash() {
  const route = window.location.hash.slice(1);

  if (route === "playground") return "world";
  return EXPERIENCE_IDS.includes(route) ? route : "home";
}

export function useHashExperience() {
  const [experience, setExperience] = useState(getExperienceFromHash);

  const experienceRef = useRef(experience);
  experienceRef.current = experience;

  useEffect(() => {
    const syncExperience = () => setExperience(getExperienceFromHash());
    const initialRoute = window.location.hash.slice(1);

    if (
      !EXPERIENCE_IDS.includes(initialRoute) &&
      initialRoute !== "playground"
    ) {
      window.history.replaceState(null, "", "#home");
    }

    window.addEventListener("hashchange", syncExperience);
    return () => window.removeEventListener("hashchange", syncExperience);
  }, []);

  const navigateExperience = useCallback((nextExperience) => {
    if (!EXPERIENCE_IDS.includes(nextExperience)) return;

    if (window.location.hash === `#${nextExperience}`) {
      setExperience(nextExperience);
    } else {
      window.location.hash = nextExperience;
    }
  }, []);

  return { experience, experienceRef, navigateExperience };
}
