import { type ReactElement } from "react";

import {
  EGRESS_DEST_EMPTY,
  EGRESS_NO_PDF,
  EGRESS_WITHDRAW_LABEL,
  badgeCopy,
  sendKindCopy,
} from "./settings-copy.js";
import type { EgressDestination } from "./settings-oi.js";

export function EgressDestinationList(props: {
  readonly destinations: readonly EgressDestination[] | undefined;
  readonly promptEnabled: boolean | undefined;
  readonly onWithdraw: (destination: EgressDestination) => void;
}): ReactElement | null {
  if (props.destinations === undefined) {
    return null;
  }
  if (props.destinations.length === 0) {
    return (
      <div className="oi-settings-destinations">
        <p>{EGRESS_NO_PDF}</p>
        <p>{EGRESS_DEST_EMPTY}</p>
      </div>
    );
  }
  return (
    <div className="oi-settings-destinations">
      <p>{EGRESS_NO_PDF}</p>
      <ul>
        {props.destinations.map((destination) => (
          <li key={destination.vendorId}>
            <DestinationRow
              destination={destination}
              promptEnabled={props.promptEnabled}
              onWithdraw={props.onWithdraw}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function DestinationRow(props: {
  readonly destination: EgressDestination;
  readonly promptEnabled: boolean | undefined;
  readonly onWithdraw: (destination: EgressDestination) => void;
}): ReactElement {
  const granted = props.destination.capabilities.some(
    (item) => item.status === "granted",
  );
  const showWithdraw = props.promptEnabled === true && granted;
  return (
    <div className="oi-settings-destination">
      <p>{props.destination.providerName}</p>
      <p>服务商标识：{props.destination.vendorId}</p>
      <ul>
        {props.destination.capabilities.map((capability) => (
          <li key={capability.id} className="oi-settings-capability">
            <span>{capability.name}</span>
            <span className="oi-settings-cap-sep" aria-hidden="true">
              ·
            </span>
            <span>
              {capability.sends.map((kind) => sendKindCopy(kind)).join("、")}
            </span>
            <span className="oi-settings-cap-sep" aria-hidden="true">
              ·
            </span>
            <span>{badgeCopy(capability.status)}</span>
          </li>
        ))}
      </ul>
      {showWithdraw ? (
        <button
          type="button"
          className="oi-settings-danger"
          onClick={() => {
            props.onWithdraw(props.destination);
          }}
        >
          {EGRESS_WITHDRAW_LABEL}
        </button>
      ) : null}
    </div>
  );
}
