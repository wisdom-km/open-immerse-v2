import { MessageChannel, type MessagePort } from "node:worker_threads";

type PortListener = (event: { data: unknown }) => void;

export class FakeMessageChannelMain {
  readonly port1: FakeElectronPort;
  readonly port2: FakeElectronPort;

  constructor() {
    const channel = new MessageChannel();
    this.port1 = wrapPort(channel.port1);
    this.port2 = wrapPort(channel.port2);
  }
}

export type FakeElectronPort = {
  postMessage(message: unknown): void;
  on(event: "message", listener: PortListener): void;
  start(): void;
  close(): void;
};

function wrapPort(port: MessagePort): FakeElectronPort {
  return {
    postMessage(message) {
      port.postMessage(message);
    },
    on(_event, listener) {
      port.on("message", (data: unknown) => {
        listener({ data });
      });
    },
    start() {
      port.start();
    },
    close() {
      port.close();
    },
  };
}
