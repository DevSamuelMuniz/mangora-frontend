import Image from "next/image";

type BrandLogoProps = {
  className?: string;
  priority?: boolean;
  sizes?: string;
  surface?: "plain" | "light";
};

export default function BrandLogo({
  className = "h-9",
  priority = false,
  sizes,
  surface = "plain",
}: BrandLogoProps) {
  return (
    <span
      className={
        surface === "light"
          ? "inline-flex shrink-0 items-center rounded-2xl bg-white/95 px-3 py-2 shadow-lg shadow-orange-950/10"
          : "inline-flex shrink-0 items-center"
      }
    >
      <span
        className={`relative block aspect-[2.525/1] shrink-0 overflow-hidden ${className}`}
      >
        <Image
          src="/mangora-logo.png"
          alt="Mangora"
          width={1448}
          height={1086}
          priority={priority}
          sizes={sizes}
          fetchPriority={priority ? "high" : undefined}
          className="absolute left-1/2 top-1/2 h-auto w-[128.5%] max-w-none"
          style={{ transform: "translate(-53.2%, -51.3%)" }}
        />
      </span>
    </span>
  );
}
