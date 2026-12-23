import type { ImageProps } from "next/image";
export default function Image({ src, alt, className, style, fill }: ImageProps) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={typeof src === "string" ? src : ""} alt={alt} className={className} style={fill ? { position:"absolute", inset:0, width:"100%", height:"100%", ...style } : style} />;
}
