import React from "react";
export const useRouter = () => ({ refresh() {}, replace(url: string) { window.location.assign(url); }, push(url: string) { window.location.assign(url); } });
export const usePathname = () => window.location.pathname;
export const useSearchParams = () => new URLSearchParams(window.location.search);
type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  onNavigate?: (event: { preventDefault: () => void }) => void;
};

export function Link({ children, onClick, onNavigate, ...props }: LinkProps) {
  return <a {...props} onClick={(event) => {
    onClick?.(event);
    if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      onNavigate?.({ preventDefault: () => event.preventDefault() });
    }
  }}>{children}</a>;
}
