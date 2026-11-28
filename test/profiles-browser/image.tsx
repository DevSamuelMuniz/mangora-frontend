import type { ImageProps } from "next/image";
export default function Image({ src, alt, className, style }: ImageProps) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={typeof src === "string" ? src : ""} alt={alt} className={className} style={style} />;
}
