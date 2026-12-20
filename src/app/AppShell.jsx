import { useEffect, useRef, useState } from "react";
import {
  isSoundEnabled,
  isSoundSupported,
  playSelect,
  subscribeSound,
  toggleSound,
} from "../shared/audio/soundEngine";

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "world", label: "World" },
  { id: "games", label: "Games" },
  { id: "gestures", label: "Gestures" },
  { id: "studio", label: "Studio" },
  { id: "companion", label: "Companion" },
];

export default function AppShell({
  children,
  experience,
  persistenceNotice,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const navigationRef = useRef(null);
  const menuToggleRef = useRef(null);
  const soundSupported = isSoundSupported();

  useEffect(() => subscribeSound(setSoundOn), []);

  useEffect(() => {
    if (menuOpen) navigationRef.current?.querySelector("a")?.focus();
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [experience]);

  return (
    <div className={`app-shell app-shell--${experience}`}>
      <header className="topbar">
        <a
          className="brand"
          href="#home"
          aria-label="MoveSync Home"
          onClick={() => playSelect()}
        >
          <svg
            className="brand-mark"
            viewBox="0 0 42 42"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M8 29C9 16 17 8 33 8c0 15-8 24-21 25" />
            <path d="M12 30 27 15" />
            <circle cx="31" cy="31" r="3" />
          </svg>
          <span className="brand-name">MoveSync</span>
        </a>

        <nav
          id="primary-navigation"
          ref={navigationRef}
          className={`primary-nav ${menuOpen ? "is-open" : ""}`}
          aria-label="Main navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape" && menuOpen) {
              setMenuOpen(false);
              menuToggleRef.current?.focus();
            }
          }}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={experience === item.id ? "page" : undefined}
              onClick={() => {
                playSelect();
                if (menuOpen) menuToggleRef.current?.focus();
                setMenuOpen(false);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="topbar-end">
          <button
            className={`sound-toggle${soundOn ? " is-on" : ""}`}
            type="button"
            disabled={!soundSupported}
            aria-pressed={soundOn}
            aria-label={
              !soundSupported
                ? "Synthesized audio is unavailable in this browser"
                : soundOn
                  ? "Mute synthesized sound effects"
                  : "Enable synthesized sound effects"
            }
            title={
              !soundSupported
                ? "Audio unavailable"
                : soundOn
                  ? "Sound on (synthesized)"
                  : "Sound off (synthesized)"
            }
            onClick={() => toggleSound()}
          >
            {soundOn ? (
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3.5 7.5h3.2L11 4v12l-4.3-3.5H3.5z" />
                <path d="M14 7.2a4.5 4.5 0 0 1 0 5.6M16.2 5a7.5 7.5 0 0 1 0 10" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3.5 7.5h3.2L11 4v12l-4.3-3.5H3.5z" />
                <path d="m14 8 4 4m0-4-4 4" />
              </svg>
            )}
            <span>{soundOn ? "Sound on" : "Sound"}</span>
          </button>

          <button
            ref={menuToggleRef}
            className="nav-toggle"
            type="button"
            aria-controls="primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => {
              if (menuOpen) menuToggleRef.current?.focus();
              setMenuOpen((open) => !open);
            }}
          >
            <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
            <span>{menuOpen ? "Close" : "Menu"}</span>
          </button>
        </div>
      </header>

      {persistenceNotice && (
        <div className="persistence-notice" role="status">
          {persistenceNotice}
        </div>
      )}

      {children}
    </div>
  );
}
