export type EgressConsentGranted = boolean | null;

const EVENT = "oi-egress-consent-decision";

export function publishEgressConsentDecision(
  granted: EgressConsentGranted,
): void {
  window.dispatchEvent(
    new CustomEvent<{ readonly granted: EgressConsentGranted }>(EVENT, {
      detail: { granted },
    }),
  );
}

export function subscribeEgressConsentDecision(
  listener: (granted: EgressConsentGranted) => void,
): () => void {
  const onEvent = (event: Event): void => {
    const granted = readGranted(event);
    if (granted === undefined) {
      return;
    }
    listener(granted);
  };
  window.addEventListener(EVENT, onEvent);
  return () => {
    window.removeEventListener(EVENT, onEvent);
  };
}

function readGranted(event: Event): EgressConsentGranted | undefined {
  if (!(event instanceof CustomEvent)) {
    return undefined;
  }
  const detail: unknown = event.detail;
  if (detail === null || typeof detail !== "object") {
    return undefined;
  }
  if (!("granted" in detail)) {
    return undefined;
  }
  const granted = detail.granted;
  if (granted === true || granted === false || granted === null) {
    return granted;
  }
  return undefined;
}
