import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// With the screenshot package and its Playwright Chromium installed, run:
// FIXTURE_BASE=http://localhost:3194 node .github/screenshots/moment-playback.mjs
const base = process.env.FIXTURE_BASE ?? 'http://localhost:3194';
const moment = [1, 'gd86-07-04.senn.eD.12930.sbeok.shnf', 16, 'gd86-07-04d2t11.mp3', 'Turn On Your Lovelight', 298, 18];
const url = `${base}/2026-10-20?${new URLSearchParams({ moment: JSON.stringify(moment) })}`;
const browser = await chromium.launch({
  args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'],
  chromiumSandbox: !process.env.GITHUB_ACTIONS,
});
try {
  const page = await browser.newPage();
  await page.route('https://archive.org/download/**', (route) => route.abort());
  await page.addInitScript(() => {
    const audio = HTMLMediaElement.prototype;
    window.mediaFixture = { position: 0, duration: 35, ready: 0, seeking: false, paused: true };
    const fixture = window.mediaFixture;
    Object.defineProperties(audio, {
      currentTime: {
        get: () => fixture.position,
        set: (value) => {
          if (value !== fixture.position) fixture.seeking = true;
          fixture.position = value;
        },
      },
      duration: { get: () => fixture.duration },
      readyState: { get: () => fixture.ready },
      seeking: { get: () => fixture.seeking },
      paused: { get: () => fixture.paused },
    });
    audio.play = function () {
      if (this.id === 'show-audio-a') fixture.paused = false;
      return new Promise(() => {});
    };
    audio.pause = function () {};
    // Source requests are deliberately aborted. Only the fixture controls the media event order.
    window.addEventListener('error', (event) => {
      if (event.target instanceof HTMLMediaElement) event.stopImmediatePropagation();
    }, true);
  });

  const media = (type, state) => page.evaluate(async ({ type, state }) => {
    Object.assign(window.mediaFixture, state);
    document.querySelector('#show-audio-a').dispatchEvent(new Event(type));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, { type, state });
  const share = page.getByRole('button', { name: 'Copy this moment' });
  async function join() {
    await page.goto(url);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByText('Details', { exact: true }).click();
    assert.equal(await share.isDisabled(), true);
  }

  await join();
  await media('loadedmetadata', { ready: 1, seeking: true });
  await media('seeked', { ready: 2, seeking: false });
  assert.equal(await share.isDisabled(), true, 'a buffering seek completion must keep sharing disabled');
  assert.equal(await page.locator('.card-line').textContent(), 'Starting…');
  await media('playing', { ready: 3 });
  assert.equal(await share.isEnabled(), true, 'playing confirms the linked position');

  await join();
  await media('loadedmetadata', { ready: 1, seeking: true });
  await media('playing', { ready: 3 });
  assert.equal(await share.isDisabled(), true, 'playing during a seek must wait for the linked position');
  await media('seeked', { seeking: false });
  assert.equal(await share.isEnabled(), true, 'seek completion uses the deferred playing event');

  await join();
  await media('loadedmetadata', { ready: 1, duration: 6, seeking: true });
  await media('seeked', { ready: 2, seeking: false });
  assert.equal(await share.isDisabled(), true, 'resetting a buffering unreachable cue must keep sharing disabled');
  assert.equal(await page.getByRole('slider', { name: 'Seek' }).getAttribute('aria-valuetext'), '0:00 of 0:06');
  await media('playing', { ready: 3 });
  assert.equal(await share.isEnabled(), true, 'actual playback confirms the restart');

  await join();
  await media('loadedmetadata', { ready: 1, seeking: true });
  await media('playing', { ready: 3 });
  await media('seeked', { seeking: false, position: 23 });
  assert.equal(await share.isDisabled(), true, 'deferred playback must wait for the corrective seek');
  await media('seeked', { seeking: false });
  assert.equal(await share.isEnabled(), true, 'the corrective seek consumes the deferred playing event');
} finally {
  await browser.close();
}
