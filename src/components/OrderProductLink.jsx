import { Link } from "react-router-dom";
import { getProductVariantUrl } from "../utils/productVariantUrl";

export default function OrderProductLink({ item, className, children }) {
  const productUrl = getProductVariantUrl(item);

  if (!productUrl) {
    return <div className={className}>{children}</div>;
  }

  return <Link className={className} to={productUrl}>{children}</Link>;
}
