import type { MdFormulaCrop, MdImageRef } from "@oi/contracts";
import type { ReactElement } from "react";

export function MdImage(props: { readonly image: MdImageRef }): ReactElement {
  return <span data-md-image="">{props.image.alt}</span>;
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
