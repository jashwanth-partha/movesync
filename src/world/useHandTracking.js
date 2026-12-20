import { useCallback, useEffect, useRef, useState } from "react";

import * as THREE from "three";

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

import { cancelCharacterInteraction } from "../features/playground/scene/interactions";

// One camera owner at a time: every start/cancel path bumps the request ids so
// in-flight async work detects it lost ownership and unwinds itself.
export function useHandTracking({ sceneApiRef, videoRef, setMode, updateStatus, setMessage, queueWorldSave, onToyRelease }) {
  const handTask = useRef(null);
  const cameraStream = useRef(null);
  const cameraRequestId = useRef(0);
  const cameraRequest = useRef(null);
  const trackingRequestId = useRef(0);
  const trackingFrame = useRef(null);
  const handDrag = useRef(null);
  const lastHandTime = useRef(0);

  const [cameraOn, setCameraOn] = useState(false);
  const [trackingOn, setTrackingOn] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [handSeen, setHandSeen] = useState(false);

  const stopCamera = useCallback(() => {
    cameraRequestId.current += 1;
    cameraRequest.current = null;
    trackingRequestId.current += 1;

    if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);

    trackingFrame.current = null;

    if (handTask.current) {
      handTask.current.close();

      handTask.current = null;
    }

    if (cameraStream.current) {
      cameraStream.current.getTracks().forEach((track) => track.stop());

      cameraStream.current = null;
    }

    if (videoRef.current) videoRef.current.srcObject = null;

    const activeHandObject = handDrag.current?.target;
    if (activeHandObject?.userData.kind === "creature") {
      activeHandObject.userData.homeX = activeHandObject.position.x;
      activeHandObject.userData.homeZ = activeHandObject.position.z;
    }
    handDrag.current = null;
    queueWorldSave();

    if (sceneApiRef.current?.handCursor) {
      sceneApiRef.current.handCursor.visible = false;
    }

    if (sceneApiRef.current?.selectionHalo) {
      sceneApiRef.current.selectionHalo.visible = false;
    }

    setCameraOn(false);

    setTrackingOn(false);

    setHandSeen(false);

    setTrackingLoading(false);

    setMode("world");

    updateStatus("Camera off");
  }, [queueWorldSave, sceneApiRef, setMode, updateStatus]);

  const startCamera = useCallback(async () => {
    if (cameraStream.current) {
      setMode("camera");
      updateStatus("Camera connected");
      return true;
    }

    if (cameraRequest.current !== null) return false;

    const requestId = cameraRequestId.current + 1;
    cameraRequestId.current = requestId;
    cameraRequest.current = requestId;

    try {
      updateStatus("Requesting camera permission...");

      let stream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "user" },

            width: { ideal: 640 },

            height: { ideal: 480 },
          },

          audio: false,
        });
      } catch (error) {
        if (
          error.name !== "OverconstrainedError" &&
          error.name !== "ConstraintNotSatisfiedError"
        ) {
          throw error;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (requestId !== cameraRequestId.current) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("Camera preview is unavailable");
      }

      cameraStream.current = stream;
      video.srcObject = stream;

      try {
        await video.play();
      } catch (error) {
        if (cameraStream.current === stream) cameraStream.current = null;
        if (video.srcObject === stream) video.srcObject = null;
        stream.getTracks().forEach((track) => track.stop());
        throw error;
      }

      if (requestId !== cameraRequestId.current) {
        if (cameraStream.current === stream) cameraStream.current = null;
        if (video.srcObject === stream) video.srcObject = null;
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }

      setCameraOn(true);

      setMode("camera");

      updateStatus("Camera connected");

      setMessage("Your world is now around you.");

      return true;
    } catch (error) {
      if (requestId !== cameraRequestId.current) return false;

      updateStatus(
        error?.name === "NotAllowedError"
          ? "Camera permission was denied"
          : "Could not open camera",
      );

      setMessage(
        "Allow camera access in your browser settings, then try again.",
      );

      return false;
    } finally {
      if (cameraRequest.current === requestId) cameraRequest.current = null;
    }
  }, [setMessage, setMode, updateStatus]);

  const startHandTracking = useCallback(async () => {
    const requestId = trackingRequestId.current + 1;
    trackingRequestId.current = requestId;

    if (!cameraStream.current || !videoRef.current) {
      await startCamera();

      if (requestId !== trackingRequestId.current) return;
      if (!cameraStream.current || !videoRef.current) return;
    }

    if (!window.isSecureContext && location.hostname !== "localhost") {
      updateStatus("Camera tracking needs HTTPS or localhost");

      return;
    }

    try {
      setTrackingLoading(true);

      updateStatus("Loading hand tracking model...");

      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      if (requestId !== trackingRequestId.current) return;

      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",

          delegate: "CPU",
        },

        runningMode: "VIDEO",

        numHands: 1,
      });

      if (requestId !== trackingRequestId.current) {
        landmarker.close();
        return;
      }

      handTask.current = landmarker;

      setTrackingOn(true);

      updateStatus("Show one hand to the camera");

      const detect = () => {
        if (requestId !== trackingRequestId.current) {
          trackingFrame.current = null;
          return;
        }

        trackingFrame.current = requestAnimationFrame(detect);

        const video = videoRef.current;

        if (!video || video.readyState < 2 || !handTask.current) return;

        const now = performance.now();

        if (now - lastHandTime.current < 70) return;

        lastHandTime.current = now;

        try {
          const result = handTask.current.detectForVideo(video, now);

          const landmarks = result.landmarks?.[0];

          if (!landmarks) {
            setHandSeen(false);

            const releasedObject = handDrag.current?.target;
            if (releasedObject?.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            }
            if (releasedObject) queueWorldSave();
            handDrag.current = null;

            const lostApi = sceneApiRef.current;

            if (lostApi?.handCursor) lostApi.handCursor.visible = false;

            if (lostApi?.selectionHalo) lostApi.selectionHalo.visible = false;

            updateStatus("Show one hand to the camera");

            return;
          }

          setHandSeen(true);

          const thumb = landmarks[4];

          const index = landmarks[8];

          const pinchDistance = Math.hypot(
            thumb.x - index.x,

            thumb.y - index.y,
          );

          const api = sceneApiRef.current;

          if (!api) return;

          // Convert MediaPipe coordinates into the visible webcam viewport.
          // The webcam uses object-fit: cover and is mirrored with scaleX(-1).
          const videoWidth = video.videoWidth || 640;
          const videoHeight = video.videoHeight || 480;
          const stageWidth = api.host.clientWidth;
          const stageHeight = api.host.clientHeight;
          if (!stageWidth || !stageHeight) return;

          const scale = Math.max(
            stageWidth / videoWidth,

            stageHeight / videoHeight,
          );

          const renderedWidth = videoWidth * scale;

          const renderedHeight = videoHeight * scale;

          const cropX = (renderedWidth - stageWidth) / 2;

          const cropY = (renderedHeight - stageHeight) / 2;

          const midpointX = (thumb.x + index.x) / 2;

          const midpointY = (thumb.y + index.y) / 2;

          const visibleX = (midpointX * renderedWidth - cropX) / stageWidth;

          const visibleY = (midpointY * renderedHeight - cropY) / stageHeight;

          // Match the mirrored front-camera display.
          const screenX = 1 - visibleX;

          const screenY = visibleY;

          const pointer = new THREE.Vector2(
            screenX * 2 - 1,

            1 - screenY * 2,
          );

          const raycaster = new THREE.Raycaster();

          raycaster.setFromCamera(pointer, api.camera);

          // Intersect the actual 3D floor instead of using fixed multipliers.
          const floor = new THREE.Plane(
            new THREE.Vector3(0, 1, 0),

            0,
          );

          const floorPoint = new THREE.Vector3();

          const hasFloorPoint = raycaster.ray.intersectPlane(
            floor,

            floorPoint,
          );

          // Hysteresis: easier to maintain a pinch than to accidentally start one.
          const pinch = handDrag.current
            ? pinchDistance < 0.085
            : pinchDistance < 0.055;

          if (hasFloorPoint) {
            api.handCursor.visible = true;

            api.handCursor.position.set(floorPoint.x, 0, floorPoint.z);

            api.cursorRing.material.color.setHex(pinch ? 0xd9f27a : 0xe77c61);

            api.cursorRing.scale.setScalar(pinch ? 1.22 : 1);
          } else {
            api.handCursor.visible = false;
          }

          if (pinch && !handDrag.current && hasFloorPoint) {
            // Select the actual object underneath the pinch position.
            const hits = raycaster.intersectObjects(api.objects, true);
            let nearest = null;

            if (hits.length) {
              let candidate = hits[0].object;

              while (candidate.parent && !api.objects.includes(candidate)) {
                candidate = candidate.parent;
              }

              if (api.objects.includes(candidate)) {
                nearest = candidate;
              }
            }

            if (nearest) {
              handDrag.current = {
                target: nearest,

                offsetX: nearest.position.x - floorPoint.x,

                offsetZ: nearest.position.z - floorPoint.z,

                moved: false,
              };

              const bounds = new THREE.Box3().setFromObject(nearest);

              const objectSize = new THREE.Vector3();

              bounds.getSize(objectSize);

              const haloRadius =
                Math.max(objectSize.x, objectSize.z) * 0.58 + 0.18;

              api.selectionHalo.scale.set(haloRadius, 1, haloRadius);

              api.selectionHalo.visible = true;

              nearest.userData.reactionUntil = performance.now() + 900;

              if (nearest.userData.kind === "creature") {
                cancelCharacterInteraction(api, nearest);
                nearest.userData.jumpVelocity =
                  nearest.userData.creatureId === "bunny" ? 4.8 : 3.7;
              } else {
                nearest.userData.vy = Math.max(
                  nearest.userData.vy || 0,

                  2.8,
                );
              }

              updateStatus("Object grabbed · move your pinched fingers");
            }
          }

          if (pinch && handDrag.current && hasFloorPoint) {
            const drag = handDrag.current;

            const target = drag.target;

            // Preserve the initial grab offset to prevent snapping.
            const desiredX = THREE.MathUtils.clamp(
              floorPoint.x + drag.offsetX,

              -5,

              5,
            );

            const desiredZ = THREE.MathUtils.clamp(
              floorPoint.z + drag.offsetZ,

              -3.5,

              3.5,
            );

            if (
              Math.hypot(
                desiredX - target.position.x,
                desiredZ - target.position.z,
              ) > 0.02
            ) {
              drag.moved = true;
            }

            // Smooth tracking without excessive lag.
            target.position.x += (desiredX - target.position.x) * 0.42;

            target.position.z += (desiredZ - target.position.z) * 0.42;

            updateStatus("Pinch detected · moving object");
          } else if (!pinch && handDrag.current) {
            const drag = handDrag.current;
            const releasedObject = drag.target;
            if (releasedObject.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            }
            handDrag.current = null;
            queueWorldSave();

            api.selectionHalo.visible = false;

            updateStatus("Object released");
            onToyRelease(api, releasedObject, drag.moved);
          } else if (!handDrag.current) {
            updateStatus("Hand detected · pinch an object to grab");
          }
        } catch {
          updateStatus("Hand tracking paused");
        }
      };

      detect();
    } catch (error) {
      if (requestId !== trackingRequestId.current) return;

      console.error("Hand tracking setup:", error);

      updateStatus("Hand tracking could not load");

      setMessage(
        "Check your internet connection and try again. Touch and mouse still work.",
      );
    } finally {
      if (requestId === trackingRequestId.current) setTrackingLoading(false);
    }
  }, [onToyRelease, queueWorldSave, sceneApiRef, setMessage, startCamera, updateStatus]);

  useEffect(() => {
    return () => {
      cameraRequestId.current += 1;
      trackingRequestId.current += 1;

      if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);

      if (handTask.current) handTask.current.close();

      if (cameraStream.current)
        cameraStream.current.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return {
    handTask,
    cameraStream,
    cameraRequestId,
    cameraRequest,
    trackingRequestId,
    trackingFrame,
    handDrag,
    cameraOn,
    trackingOn,
    trackingLoading,
    handSeen,
    stopCamera,
    startCamera,
    startHandTracking,
  };
}
