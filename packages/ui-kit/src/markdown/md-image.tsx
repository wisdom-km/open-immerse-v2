import type { MdFormulaCrop, MdImageRef } from "@oi/contracts";
import { useState } from "react";
import type { ReactElement } from "react";

export function MdImage(props: { readonly image: MdImageRef }): ReactElement {
  const assetId = props.image.assetId;
  const [failedAssetId, setFailedAssetId] = useState<string | null>(null);
  if (assetId === null || failedAssetId === assetId) {
    return (
      <span data-md-image="" data-md-image-placeholder="">
        {props.image.alt}
      </span>
    );
  }
  return (
    <img
      alt={props.image.alt}
      src={`oi-asset://asset/${assetId}`}
      data-md-image=""
      onError={() => {
        setFailedAssetId(assetId);
      }}
    />
  );
}

export function FormulaCrop(props: {
  readonly crop: MdFormulaCrop;
}): ReactElement {
  if ("kind" in props.crop) {
    return <span data-page-link="">{props.crop.page}</span>;
  }
  return (
    <img
      alt=""
      src={`oi-asset://asset/${props.crop.assetId}`}
      data-formula-crop=""
    />
  );
}
