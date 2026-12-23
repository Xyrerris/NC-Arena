#!/usr/bin/env node
/**
 * Boots the project's Android emulator before `expo run:android`, so that `npm run android`
 * is a single command on a cold machine instead of "open Android Studio, start the AVD, wait,
 * then run".
 *
 * Only the wanted AVD counts. A handset on USB, or another emulator, is ignored: it used to be
 * taken as "a device is there", so with the owner's phone plugged in the app was installed on the
 * phone. With `--run` the script goes on to `expo run:android --device <that AVD>`, because
 * without a name Expo picks the first device adb lists. Anything after `--run` is passed to Expo.
 * To target something else on purpose: `ANDROID_AVD=<name>`, or `npx expo run:android --device`.
 *
 * Where the SDK lives is `scripts/android-sdk.mjs`' problem, and it is resolved on first use
 * rather than at import, so that "no SDK installed" prints the message below instead of a
 * stack trace from a module that never got to run.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { adbPath, emulatorPath } from './android-sdk.mjs';

/** The AVD this project develops against. `ANDROID_AVD` overrides it for one-off runs. */
const WANTED_AVD = process.env.ANDROID_AVD ?? 'Galaxy_S22_Ultra';
/** A cold boot of a Pixel-class AVD is ~60s; a first boot after an image update can be far worse. */
const BOOT_TIMEOUT_MS = 240_000;
const POLL_INTERVAL_MS = 2_000;

const sleep = (ms) => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

const run = (command, args) => spawnSync(command, args, { encoding: 'utf8' });

const adb = (...args) => {
  const result = run(adbPath(), args);
  if (result.status !== 0) {
    throw new Error(`adb ${args.join(' ')} failed:\n${result.stderr || result.stdout}`);
  }
  return (result.stdout ?? '').trim();
};

/** Polling variant: a device that is mid-boot answers with errors, and that is not a failure. */
const adbQuiet = (...args) => {
  const result = run(adbPath(), args);
  return result.status === 0 ? (result.stdout ?? '').trim() : '';
};

const attachedSerials = () =>
  adb('devices')
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter(([serial, state]) => serial && state === 'device')
    .map(([serial]) => serial);

/**
 * `sys.boot_completed` flips while the boot animation is still on screen and the package
 * manager is still settling; installing an APK in that window fails. Both properties together
 * are the usual "actually usable" signal.
 *
 * `init.svc.bootanim` is `running` mid-animation and `stopped` afterwards — but on images that
 * ship with `debug.sf.nobootanimation=1` (the API 36 Galaxy profile does) the service never
 * starts, so the property is simply absent. Requiring `stopped` there waits forever on a device
 * that has been ready for minutes; only `running` means "not yet".
 */
const isUsable = (serial) =>
  adbQuiet('-s', serial, 'shell', 'getprop', 'sys.boot_completed') === '1' &&
  adbQuiet('-s', serial, 'shell', 'getprop', 'init.svc.bootanim') !== 'running';

/** Accepts `Galaxy S22 Ultra` for the AVD that `emulator -list-avds` calls `Galaxy_S22_Ultra`. */
const normalise = (name) => name.replace(/[\s_-]+/g, '').toLowerCase();

/** The serial of the running emulator that is `avd`, or null. adb ends the name with `\r\r\n`. */
const serialOf = (avd) =>
  attachedSerials()
    .filter((serial) => serial.startsWith('emulator-'))
    .find((serial) => adbQuiet('-s', serial, 'emu', 'avd', 'name').split(/[\r\n]/)[0] === avd) ??
  null;

const resolveAvd = () => {
  const result = run(emulatorPath(), ['-list-avds']);
  if (result.status !== 0) {
    throw new Error(`emulator -list-avds failed:\n${result.stderr || result.stdout}`);
  }
  const avds = (result.stdout ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const match = avds.find((avd) => normalise(avd) === normalise(WANTED_AVD));
  if (!match) {
    throw new Error(
      `AVD "${WANTED_AVD}" not found. Available:\n${avds.map((a) => `  ${a}`).join('\n') || '  (none)'}\n` +
        'Create it in Android Studio (Device Manager), or set ANDROID_AVD to one of the above.',
    );
  }
  return match;
};

const launch = (avd) => {
  const emulator = emulatorPath();
  const child = spawn(emulator, ['-avd', avd], {
    // Some emulator builds resolve their engine binaries relative to the working directory.
    cwd: dirname(emulator),
    detached: true,
    stdio: 'ignore',
  });
  // The emulator must outlive this script — `expo run:android` is what needs it, not us.
  child.unref();
};

const waitForBoot = (avd) => {
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const serial = serialOf(avd);
    if (serial && isUsable(serial)) return serial;
    sleep(POLL_INTERVAL_MS);
  }
  throw new Error(
    `"${avd}" did not finish booting within ${BOOT_TIMEOUT_MS / 1000}s. ` +
      'Check the emulator window, then re-run.',
  );
};

/** Expo's CLI, run with this Node rather than through a shell, so arguments need no quoting. */
const runAndroid = (avd, args) => {
  const cli = createRequire(import.meta.url).resolve('expo/bin/cli');
  const result = spawnSync(process.execPath, [cli, 'run:android', '--device', avd, ...args], {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
};

const main = () => {
  const [flag, ...expoArgs] = process.argv.slice(2);
  const avd = resolveAvd();
  if (serialOf(avd) === null) {
    console.log(`Starting emulator "${avd}"...`);
    launch(avd);
  }
  console.log(`${avd} is ready as ${waitForBoot(avd)}.`);
  if (flag === '--run') runAndroid(avd, expoArgs);
};

try {
  main();
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
