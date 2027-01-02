import { FuseV1Options, FuseVersion } from "@electron/fuses";

/** ARCHITECTURE §9 的 7 项开关。对象冻结，供 afterPack 与单测共用。 */
export const architectureFuses = Object.freeze({
  RunAsNode: false,
  EnableNodeOptionsEnvironmentVariable: false,
  EnableNodeCliInspectArguments: false,
  EnableCookieEncryption: true,
  OnlyLoadAppFromAsar: true,
  EnableEmbeddedAsarIntegrityValidation: true,
  GrantFileProtocolExtraPrivileges: false,
});

export function fuseFlipConfig() {
  return {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: architectureFuses.RunAsNode,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]:
      architectureFuses.EnableNodeOptionsEnvironmentVariable,
    [FuseV1Options.EnableNodeCliInspectArguments]:
      architectureFuses.EnableNodeCliInspectArguments,
    [FuseV1Options.EnableCookieEncryption]:
      architectureFuses.EnableCookieEncryption,
    [FuseV1Options.OnlyLoadAppFromAsar]: architectureFuses.OnlyLoadAppFromAsar,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]:
      architectureFuses.EnableEmbeddedAsarIntegrityValidation,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]:
      architectureFuses.GrantFileProtocolExtraPrivileges,
  };
}

export const architectureFuseNames = Object.freeze(
  Object.keys(architectureFuses),
);
