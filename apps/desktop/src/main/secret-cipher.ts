import { Buffer } from "node:buffer";
import { safeStorage } from "electron";

import type { SecretCipher } from "@oi/feature-settings/main";

export type SafeStoragePort = {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Uint8Array;
  decryptString(buffer: Uint8Array): string;
};

export function electronSecretCipher(): SecretCipher {
  return createSafeStorageCipher(readSafeStorage());
}

function readSafeStorage(): SafeStoragePort | undefined {
  try {
    const port = safeStorage as SafeStoragePort;
    if (typeof port.isEncryptionAvailable !== "function") {
      return undefined;
    }
    return port;
  } catch {
    return undefined;
  }
}

export function createSafeStorageCipher(
  port: SafeStoragePort | undefined,
): SecretCipher {
  return {
    available() {
      return encryptionAvailable(port);
    },
    seal(plain) {
      return sealPlain(port, plain);
    },
    open(sealed) {
      return openSealed(port, sealed);
    },
  };
}

function encryptionAvailable(port: SafeStoragePort | undefined): boolean {
  if (port === undefined) {
    return false;
  }
  try {
    return port.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function sealPlain(
  port: SafeStoragePort | undefined,
  plain: string,
): string | undefined {
  if (!encryptionAvailable(port) || port === undefined) {
    return undefined;
  }
  try {
    return Buffer.from(port.encryptString(plain)).toString("base64");
  } catch {
    return undefined;
  }
}

function openSealed(
  port: SafeStoragePort | undefined,
  sealed: string,
): string | undefined {
  if (!encryptionAvailable(port) || port === undefined) {
    return undefined;
  }
  try {
    const plain = port.decryptString(Buffer.from(sealed, "base64"));
    return plain.length > 0 ? plain : undefined;
  } catch {
    return undefined;
  }
}
