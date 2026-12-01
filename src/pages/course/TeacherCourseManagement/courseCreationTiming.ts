/** Keep the local demonstration readable while longer curricula share a bounded step budget. */
export const DEMO_COURSE_TIMING = {
  analysis: 2500,
  arrangement: 3500,
  chapter: 650,
  save: 1500,
};

export function demoCourseStepDelay(stepCount: number) {
  return Math.round(Math.min(900, Math.max(150, 16000 / Math.max(1, stepCount))));
}

/** Cancellation also releases the pending timer and abort listener. */
export function waitForCourseProgress(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
