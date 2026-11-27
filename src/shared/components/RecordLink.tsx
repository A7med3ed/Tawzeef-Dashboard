import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useLocation, type LinkProps } from "react-router-dom";

export function DetailLink({ children, className = "", ...props }: LinkProps) {
  const location = useLocation();
  return <Link {...props} state={{ returnTo: `${location.pathname}${location.search}`, ...props.state }} className={`application-open-link ${className}`.trim()}>{children}<ArrowRight aria-hidden="true" size={15} /></Link>;
}

export function BackLink({ children, className = "", ...props }: LinkProps) {
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
  const target = typeof returnTo === "string" && returnTo.startsWith("/admin/") ? returnTo : props.to;
  return <Link {...props} to={target} className={`button button--secondary ${className}`.trim()}><ArrowLeft aria-hidden="true" size={17} />{children}</Link>;
}
