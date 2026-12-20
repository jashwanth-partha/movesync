import CompanionView from "./CompanionView";
import GamesView from "./GamesView";
import GesturePlayView from "./GesturePlayView";
import HomeView from "./HomeView";
import StudioView from "./StudioView";

export default function ExperienceScreen({
  experience,
  environmentName,
  environment,
  setEnvironment,
  selected,
  setSelected,
  chosen,
  cameraOn,
  trackingOn,
  trackingLoading,
  activeGesture,
  handStreamRef,
  onToggleCamera,
  onToggleTracking,
  message,
  studioColor,
  setStudioColor,
  studioScale,
  setStudioScale,
  studioCreations,
  activeStudioCreationId,
  characterAppearances,
  onSaveStudioCreation,
  onUpdateStudioCreation,
  onOpenStudioCreation,
  onRemoveStudioCreation,
  onClearActiveCreation,
  onApplyToLivingWorld,
  progressSnapshot,
  onGreetCreature,
  onReactCreature,
  onOpenCompanion,
}) {
  if (experience === "world") return null;

  if (experience === "home") {
    return (
      <HomeView
        environmentName={environmentName}
        selected={selected}
        onGreetCreature={onGreetCreature}
        onOpenCompanion={onOpenCompanion}
      />
    );
  }

  if (experience === "games") {
    return <GamesView progressSnapshot={progressSnapshot} />;
  }

  if (experience === "gestures") {
    return (
      <GesturePlayView
        cameraOn={cameraOn}
        trackingOn={trackingOn}
        trackingLoading={trackingLoading}
        activeGesture={activeGesture}
        handStreamRef={handStreamRef}
        onToggleCamera={onToggleCamera}
        onToggleTracking={onToggleTracking}
      />
    );
  }

  if (experience === "studio") {
    return (
      <StudioView
        selected={selected}
        environment={environment}
        studioColor={studioColor}
        studioScale={studioScale}
        characterAppearances={characterAppearances}
        studioCreations={studioCreations}
        activeStudioCreationId={activeStudioCreationId}
        onSaveStudioCreation={onSaveStudioCreation}
        onUpdateStudioCreation={onUpdateStudioCreation}
        onOpenStudioCreation={onOpenStudioCreation}
        onRemoveStudioCreation={onRemoveStudioCreation}
        onClearActiveCreation={onClearActiveCreation}
        onApplyToLivingWorld={onApplyToLivingWorld}
      />
    );
  }

  if (experience === "companion") {
    return (
      <CompanionView
        selected={selected}
        setSelected={setSelected}
        onReactCreature={onReactCreature}
      />
    );
  }

  return null;
}
