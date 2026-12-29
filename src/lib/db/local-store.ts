import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseState } from '../types';
import { createInitialSeedState } from './seed';

function getDataFilePath(): string {
  if (process.env.BABY_SHOWER_DATA_FILE?.trim()) {
    return process.env.BABY_SHOWER_DATA_FILE.trim();
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'baby-shower-db.json');
  }
  return path.join(process.cwd(), '.data', 'baby-shower-db.json');
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function withLocalLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

let memoryFallbackState: DatabaseState | null = null;

function hydrateLocalState(rawState: Partial<DatabaseState>): DatabaseState {
  const seed = createInitialSeedState();
  return {
    settings: {
      ...seed.settings,
      ...(rawState.settings ?? {}),
      themeVariant: rawState.settings?.themeVariant === 'girl' ? 'girl' : 'boy',
      balloonStyle:
        rawState.settings?.balloonStyle === 'foil_3d' ? 'foil_3d' : 'watercolor_bubble',
      fontPreset: rawState.settings?.fontPreset === 'baloo2' ? 'baloo2' : 'fredoka',
      giftGratitudeNote:
        rawState.settings?.giftGratitudeNote || seed.settings.giftGratitudeNote,
    },
    superGroups: (rawState.superGroups ?? []).map((sg) => ({
      ...sg,
      customMessage: sg.customMessage ?? '',
      shareAttendees: sg.shareAttendees !== false,
      shareGiftActivity: sg.shareGiftActivity !== false,
    })),
    groups: (rawState.groups ?? seed.groups).map((g) => ({
      ...g,
      superGroupId: g.superGroupId ?? null,
      isOpenGroup: Boolean(g.isOpenGroup),
      maxSeatsPerRsvp: Math.max(1, g.maxSeatsPerRsvp ?? 2),
      showGroupAttendees: Boolean(g.showGroupAttendees),
      showGroupGiftActivity: Boolean(g.showGroupGiftActivity),
    })),
    gifts: rawState.gifts ?? seed.gifts,
    rsvps: rawState.rsvps ?? [],
    contributions: rawState.contributions ?? [],
    invitees: rawState.invitees ?? [],
    groupPools: (rawState.groupPools ?? []).map((p) => ({
      ...p,
      superGroupId: p.superGroupId ?? null,
    })),
    groupPoolPledges: rawState.groupPoolPledges ?? [],
  };
}

export async function readLocalState(): Promise<DatabaseState> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const clean = raw.replace(/^\uFEFF/, '');
    const parsed = JSON.parse(clean) as Partial<DatabaseState>;
    return hydrateLocalState(parsed);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('[Local DB Read Error]', error);
      if (memoryFallbackState) return memoryFallbackState;
      memoryFallbackState = createInitialSeedState();
      return memoryFallbackState;
    }
    const seed = memoryFallbackState ?? createInitialSeedState();
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(seed, null, 2), 'utf8');
    } catch (writeErr) {
      console.error('[Local DB Seed Fallback]', writeErr);
      memoryFallbackState = seed;
    }
    return seed;
  }
}

export async function writeLocalState(state: DatabaseState): Promise<void> {
  const filePath = getDataFilePath();
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (error) {
    console.error('[Local DB Write Fallback]', error);
    memoryFallbackState = state;
  }
}
