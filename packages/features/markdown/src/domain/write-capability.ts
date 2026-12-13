import type { MdCapabilities } from "@oi/contracts";

/**
 * v2 不注入 MdFileWriter。没有写入端口，能力保持只读。
 */
export function writeCapability(): MdCapabilities {
  return { canWrite: false };
}
