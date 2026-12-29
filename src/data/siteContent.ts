import { loudGames, organizationMilestones, type GameData } from "./loudData";
import { players, type Player } from "./playerData";
import siteContentSnapshot from "./siteContent.snapshot.json";

export type TimelineItem = {
  id: string;
  year: string;
  title: string;
  description: string;
};

export type SiteContent = {
  modalities: GameData[];
  players: Player[];
  timeline: TimelineItem[];
};

export type ContentSection = keyof SiteContent;
export type ContentItem = GameData | Player | TimelineItem;

export function createDefaultContent(): SiteContent {
  const sourceContent: SiteContent = {
    modalities: loudGames.map((item) => ({
      ...item,
      currentRoster: [...item.currentRoster],
      staff: [...item.staff],
      achievements: [...item.achievements],
      recentMoves: [...item.recentMoves],
      results: item.results.map((result) => ({ ...result })),
    })),
    players: players.map((item) => ({ ...item, signaturePalette: [...item.signaturePalette] })),
    timeline: organizationMilestones.map((item, index) => ({
      ...item,
      id: `timeline-${item.year}-${index + 1}`,
    })),
  };

  if (isSiteContent(siteContentSnapshot)) {
    return JSON.parse(JSON.stringify(siteContentSnapshot)) as SiteContent;
  }

  return sourceContent;
}

export function isSiteContent(value: unknown): value is SiteContent {
  if (!value || typeof value !== "object") return false;
  const content = value as Record<string, unknown>;
  return (
    Array.isArray(content.modalities) &&
    content.modalities.every(isGameData) &&
    Array.isArray(content.players) &&
    content.players.every(isPlayer) &&
    Array.isArray(content.timeline) &&
    content.timeline.every(isTimelineItem)
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function isGameData(value: unknown): value is GameData {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  const safeArchiveUrl =
    typeof item.archiveUrl === "string" &&
    (item.archiveUrl === "" || /^https?:\/\//i.test(item.archiveUrl));
  return (
    typeof item.id === "string" &&
    typeof item.label === "string" &&
    typeof item.description === "string" &&
    typeof item.status === "string" &&
    isStringArray(item.currentRoster) &&
    isStringArray(item.staff) &&
    isStringArray(item.achievements) &&
    isStringArray(item.recentMoves) &&
    typeof item.marketWatch === "string" &&
    Array.isArray(item.results) &&
    item.results.every((result) => {
      if (!result || typeof result !== "object") return false;
      const entry = result as Record<string, unknown>;
      return ["date", "place", "event", "note"].every((key) => typeof entry[key] === "string");
    }) &&
    safeArchiveUrl
  );
}

export function isPlayer(value: unknown): value is Player {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.nickname === "string" &&
    typeof item.realName === "string" &&
    typeof item.nationality === "string" &&
    typeof item.flag === "string" &&
    typeof item.role === "string" &&
    (item.roleCategory === "player" || item.roleCategory === "coach" || item.roleCategory === "staff") &&
    (item.gridPosition === undefined || (typeof item.gridPosition === "number" && Number.isInteger(item.gridPosition) && item.gridPosition >= 1)) &&
    typeof item.joinDate === "string" &&
    typeof item.modality === "string" &&
    typeof item.modalityId === "string" &&
    typeof item.highlight === "string" &&
    Array.isArray(item.signaturePalette) &&
    item.signaturePalette.length === 2 &&
    item.signaturePalette.every((color) => typeof color === "string" && /^#[\da-f]{6}$/i.test(color))
  );
}

export function isTimelineItem(value: unknown): value is TimelineItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.year === "string" &&
    typeof item.title === "string" &&
    typeof item.description === "string"
  );
}
