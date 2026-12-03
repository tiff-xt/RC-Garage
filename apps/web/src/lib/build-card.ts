import { countPacks, partLabel, type VehicleProfile } from "@rc-fleets/core";
import { brand } from "@rc-fleets/core";
import { vehicleTypeLabels } from "./vehicle-types";

/*
 * The build card: a picture of a rig for posting in groups and chats. It is
 * drawn in the browser, so it works for guests and nothing is uploaded.
 * Only what a shared rig page would show goes on it: no notes, prices or
 * dates.
 */

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

// The Pit Lane palette, fixed so the card looks the same in light and dark.
const asphalt = "#15171A";
const panel = "#1F2328";
const chalk = "#F2F0EB";
const muted = "#A7ADB5";
const red = "#DC2026";
const steel = "#7C9CBF";

const display = '"Barlow Condensed", "Barlow", sans-serif';
const sans = '"Barlow", system-ui, sans-serif';

/** Shortens text with an ellipsis until it fits the width. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
): string {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

async function loadPhoto(url: string | undefined): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    // Fetched as data rather than drawn from an <img>, so the canvas stays
    // exportable. A photo that cannot be fetched is simply left off.
    const response = await fetch(url);
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

function drawHazard(ctx: CanvasRenderingContext2D): void {
  const height = 16;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CARD_WIDTH, height);
  ctx.clip();
  ctx.fillStyle = asphalt;
  ctx.fillRect(0, 0, CARD_WIDTH, height);
  ctx.fillStyle = red;
  for (let x = -height; x < CARD_WIDTH + height; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height, 0);
    ctx.lineTo(x + height + 28, 0);
    ctx.lineTo(x + 28, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Draws the card and returns it as a PNG. */
export async function renderBuildCard(
  profile: VehicleProfile,
  coverUrl?: string,
): Promise<Blob> {
  const { vehicle, components, history } = profile;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the card.");

  // The page's own fonts, loaded before measuring any text with them.
  await Promise.all([
    document.fonts.load(`italic 700 96px ${display}`),
    document.fonts.load(`600 28px ${display}`),
    document.fonts.load(`600 28px ${sans}`),
    document.fonts.load(`400 24px ${sans}`),
  ]).catch(() => undefined);
  const photo = await loadPhoto(coverUrl);

  ctx.fillStyle = asphalt;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawHazard(ctx);

  const margin = 64;
  const textWidth = photo ? 560 : CARD_WIDTH - margin * 2;

  if (photo) {
    // Cover-fit the photo into a rounded frame on the right.
    const frame = { x: 664, y: 72, w: 472, h: 440 };
    const scale = Math.max(frame.w / photo.width, frame.h / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(frame.x, frame.y, frame.w, frame.h, 24);
    ctx.clip();
    ctx.drawImage(
      photo,
      frame.x + (frame.w - w) / 2,
      frame.y + (frame.h - h) / 2,
      w,
      h,
    );
    ctx.restore();
  }

  ctx.textBaseline = "alphabetic";

  // Wordmark
  ctx.font = `italic 700 34px ${display}`;
  ctx.fillStyle = red;
  ctx.fillText("RC", margin, 92);
  ctx.fillStyle = chalk;
  ctx.fillText(" FLEETS", margin + ctx.measureText("RC").width, 92);

  // Rig name, shrunk until it fits on one line.
  const name = vehicle.name.toUpperCase();
  let size = 124;
  do {
    ctx.font = `italic 700 ${size}px ${display}`;
    size -= 6;
  } while (ctx.measureText(name).width > textWidth && size > 58);
  ctx.fillStyle = chalk;
  ctx.fillText(fit(ctx, name, textWidth), margin, 212);

  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");
  ctx.font = `600 30px ${sans}`;
  ctx.fillStyle = steel;
  ctx.fillText(
    fit(
      ctx,
      [vehicleTypeLabels[vehicle.type], makeModel].filter(Boolean).join(", "),
      textWidth,
    ),
    margin,
    262,
  );

  // Up to five parts, one per line.
  const shown = components.slice(0, 5);
  let y = 322;
  for (const part of shown) {
    ctx.font = `600 20px ${sans}`;
    ctx.fillStyle = muted;
    ctx.fillText(fit(ctx, part.slot.toUpperCase(), 150), margin, y);
    ctx.font = `600 26px ${sans}`;
    ctx.fillStyle = chalk;
    ctx.fillText(fit(ctx, partLabel(part), textWidth - 170), margin + 170, y);
    y += 44;
  }
  if (components.length > shown.length) {
    ctx.font = `400 22px ${sans}`;
    ctx.fillStyle = muted;
    const more = components.length - shown.length;
    ctx.fillText(
      more === 1 ? "and 1 more part" : `and ${more} more parts`,
      margin + 170,
      y,
    );
  }

  // Footer bar
  ctx.fillStyle = panel;
  ctx.fillRect(0, CARD_HEIGHT - 78, CARD_WIDTH, 78);
  const packs = countPacks(history);
  const stats = [
    components.length === 1
      ? "1 part fitted"
      : `${components.length} parts fitted`,
    packs > 0 ? (packs === 1 ? "1 pack run" : `${packs} packs run`) : "",
    history.length === 1 ? "1 log entry" : `${history.length} log entries`,
  ].filter(Boolean);
  ctx.font = `600 24px ${sans}`;
  ctx.fillStyle = chalk;
  ctx.fillText(stats.join("     "), margin, CARD_HEIGHT - 30);
  ctx.fillStyle = muted;
  const site = new URL(brand.url).host.replace(/^www\./, "");
  ctx.textAlign = "right";
  ctx.fillText(site, CARD_WIDTH - margin, CARD_HEIGHT - 30);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The card could not be made into a picture."));
    }, "image/png");
  });
}

/** A file name for the card, from the rig's name. */
export function buildCardFileName(rigName: string): string {
  const slug = rigName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "rig"}-build-card.png`;
}
