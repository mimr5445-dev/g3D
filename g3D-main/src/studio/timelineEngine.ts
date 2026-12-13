import {
  StudioProject,
  StudioShot,
  TimelineClip,
  TimelineTrackType,
} from "./types";

export function resolveActiveShotAtTime(
  project: StudioProject,
  currentTime: number
): { shot: StudioShot; shotIndex: number; shotLocalTime: number } {
  if (!project.shots || project.shots.length === 0) {
    throw new Error("Project must contain at least one shot");
  }

  const sorted = [...project.shots].sort((a, b) => a.startTime - b.startTime);
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const end = s.startTime + s.duration;
    if (currentTime >= s.startTime && currentTime < end) {
      return {
        shot: s,
        shotIndex: i,
        shotLocalTime: Math.max(0, currentTime - s.startTime),
      };
    }
  }

  // Fallback to last shot if playhead is at or past end
  const lastIdx = sorted.length - 1;
  const last = sorted[lastIdx];
  if (currentTime < sorted[0].startTime) {
    return { shot: sorted[0], shotIndex: 0, shotLocalTime: 0 };
  }
  return {
    shot: last,
    shotIndex: lastIdx,
    shotLocalTime: Math.min(last.duration, Math.max(0, currentTime - last.startTime)),
  };
}

export function getActiveTextClipsAtTime(
  project: StudioProject,
  currentTime: number
): TimelineClip[] {
  const textTrack = project.tracks.find((t) => t.type === "texts");
  if (textTrack && (!textTrack.visible || textTrack.muted)) return [];
  return project.clips.filter(
    (c) =>
      c.trackType === "texts" &&
      currentTime >= c.startTime &&
      currentTime <= c.startTime + c.duration
  );
}

export function syncShotTrackClips(project: StudioProject): StudioProject {
  const sortedShots = [...project.shots].sort((a, b) => a.startTime - b.startTime);
  // Keep non-shot clips intact and regenerate shot track clips cleanly from project.shots
  const nonShotClips = project.clips.filter((c) => c.trackType !== "shots");
  const shotColors = ["#d97706", "#0284c7", "#059669", "#7c3aed", "#e11d48"];

  const shotClips: TimelineClip[] = sortedShots.map((shot, idx) => ({
    id: `clip_shot_${shot.id}`,
    trackType: "shots",
    label: shot.name,
    startTime: shot.startTime,
    duration: shot.duration,
    color: shotColors[idx % shotColors.length],
    linkedShotId: shot.id,
    keyframes: [],
  }));

  const maxShotEnd = sortedShots.reduce(
    (acc, s) => Math.max(acc, s.startTime + s.duration),
    0
  );
  const maxClipEnd = nonShotClips.reduce(
    (acc, c) => Math.max(acc, c.startTime + c.duration),
    0
  );
  const nextDuration = Math.max(project.duration, maxShotEnd, maxClipEnd, 4);

  return {
    ...project,
    shots: sortedShots,
    clips: [...shotClips, ...nonShotClips],
    duration: Math.round(nextDuration * 10) / 10,
    loopEnd: Math.min(Math.max(project.loopEnd, 2), Math.round(nextDuration * 10) / 10),
  };
}

export function moveTimelineClip(
  project: StudioProject,
  clipId: string,
  newStartTime: number
): StudioProject {
  const clampedStart = Math.max(0, Math.round(newStartTime * 20) / 20);
  const targetClip = project.clips.find((c) => c.id === clipId);
  if (!targetClip) return project;

  if (targetClip.trackType === "shots" && targetClip.linkedShotId) {
    const updatedShots = project.shots.map((s) =>
      s.id === targetClip.linkedShotId ? { ...s, startTime: clampedStart } : s
    );
    return syncShotTrackClips({ ...project, shots: updatedShots });
  }

  // Also update linked VFX entity start time if it's a VFX clip
  const updatedEntities =
    targetClip.trackType === "vfx" && targetClip.linkedEntityId
      ? project.entities.map((e) =>
          e.id === targetClip.linkedEntityId ? { ...e, vfxStartTime: clampedStart } : e
        )
      : project.entities;

  const updatedClips = project.clips.map((c) =>
    c.id === clipId ? { ...c, startTime: clampedStart } : c
  );
  return syncShotTrackClips({
    ...project,
    entities: updatedEntities,
    clips: updatedClips,
  });
}

export function resizeTimelineClip(
  project: StudioProject,
  clipId: string,
  newStartTime: number,
  newDuration: number
): StudioProject {
  const start = Math.max(0, Math.round(newStartTime * 20) / 20);
  const dur = Math.max(0.4, Math.round(newDuration * 20) / 20);
  const targetClip = project.clips.find((c) => c.id === clipId);
  if (!targetClip) return project;

  if (targetClip.trackType === "shots" && targetClip.linkedShotId) {
    const updatedShots = project.shots.map((s) =>
      s.id === targetClip.linkedShotId
        ? { ...s, startTime: start, duration: dur }
        : s
    );
    return syncShotTrackClips({ ...project, shots: updatedShots });
  }

  const updatedEntities =
    targetClip.trackType === "vfx" && targetClip.linkedEntityId
      ? project.entities.map((e) =>
          e.id === targetClip.linkedEntityId
            ? { ...e, vfxStartTime: start, vfxDuration: dur }
            : e
        )
      : project.entities;

  const updatedClips = project.clips.map((c) =>
    c.id === clipId ? { ...c, startTime: start, duration: dur } : c
  );

  return syncShotTrackClips({
    ...project,
    entities: updatedEntities,
    clips: updatedClips,
  });
}

export function splitTimelineClipAtPlayhead(
  project: StudioProject,
  clipId: string,
  playheadTime: number
): StudioProject {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;
  const minPiece = 0.4;
  if (
    playheadTime <= clip.startTime + minPiece ||
    playheadTime >= clip.startTime + clip.duration - minPiece
  ) {
    return project;
  }

  const firstDur = Math.round((playheadTime - clip.startTime) * 20) / 20;
  const secondDur = Math.round((clip.duration - firstDur) * 20) / 20;

  if (clip.trackType === "shots" && clip.linkedShotId) {
    const origShot = project.shots.find((s) => s.id === clip.linkedShotId);
    if (!origShot) return project;
    const clonedShot: StudioShot = JSON.parse(JSON.stringify(origShot));
    clonedShot.id = `shot_${Date.now().toString(36)}`;
    clonedShot.name = `${origShot.name} (جزء 2)`;
    clonedShot.startTime = playheadTime;
    clonedShot.duration = secondDur;

    const updatedShots = project.shots.map((s) =>
      s.id === origShot.id ? { ...s, duration: firstDur } : s
    );
    return syncShotTrackClips({
      ...project,
      shots: [...updatedShots, clonedShot],
    });
  }

  const secondClip: TimelineClip = {
    ...JSON.parse(JSON.stringify(clip)),
    id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    label: `${clip.label} (2)`,
    startTime: playheadTime,
    duration: secondDur,
  };

  const updatedClips = project.clips.map((c) =>
    c.id === clip.id ? { ...c, duration: firstDur } : c
  );

  return syncShotTrackClips({
    ...project,
    clips: [...updatedClips, secondClip],
  });
}

export function duplicateTimelineClip(
  project: StudioProject,
  clipId: string
): StudioProject {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;

  if (clip.trackType === "shots" && clip.linkedShotId) {
    const origShot = project.shots.find((s) => s.id === clip.linkedShotId);
    if (!origShot) return project;
    const maxEnd = project.shots.reduce(
      (m, s) => Math.max(m, s.startTime + s.duration),
      0
    );
    const clonedShot: StudioShot = JSON.parse(JSON.stringify(origShot));
    clonedShot.id = `shot_${Date.now().toString(36)}`;
    clonedShot.name = `${origShot.name} (نسخة)`;
    clonedShot.startTime = maxEnd;
    return syncShotTrackClips({
      ...project,
      shots: [...project.shots, clonedShot],
    });
  }

  const copy: TimelineClip = {
    ...JSON.parse(JSON.stringify(clip)),
    id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    label: `${clip.label} (نسخة)`,
    startTime: clip.startTime + clip.duration + 0.2,
  };

  return syncShotTrackClips({
    ...project,
    clips: [...project.clips, copy],
  });
}

export function deleteTimelineClip(
  project: StudioProject,
  clipId: string
): StudioProject {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip) return project;

  if (clip.trackType === "shots" && clip.linkedShotId) {
    if (project.shots.length <= 1) return project; // Keep at least 1 shot
    return syncShotTrackClips({
      ...project,
      shots: project.shots.filter((s) => s.id !== clip.linkedShotId),
    });
  }

  return syncShotTrackClips({
    ...project,
    clips: project.clips.filter((c) => c.id !== clipId),
  });
}

export function moveClipToTrack(
  project: StudioProject,
  clipId: string,
  targetTrack: TimelineTrackType
): StudioProject {
  const clip = project.clips.find((c) => c.id === clipId);
  if (!clip || clip.trackType === "shots" || targetTrack === "shots") {
    return project;
  }
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId ? { ...c, trackType: targetTrack } : c
    ),
  };
}
