type Props = { size?: number; className?: string };

export function BrandMark({ size = 32, className = "" }: Props) {
  return (
    <img
      src="/favicon.png"
      alt=""
      width={size}
      height={size}
      className={`brand-mark ${className}`.trim()}
      draggable={false}
    />
  );
}
