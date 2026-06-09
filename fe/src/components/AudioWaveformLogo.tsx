import { useEffect, useRef, useState } from "react";

/** Same animated canvas logo as vhoisai.in (no framer-motion). */
export function AudioWaveformLogo({ size = "md" }: { size?: "sm" | "md" | "xl" }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | undefined>(undefined);
  const logoImageRef = useRef<HTMLImageElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [logoReady, setLogoReady] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.src = "/logo-dark.png";
    img.onload = () => {
      logoImageRef.current = img;
      setLogoReady(true);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sizePx = 420;
    canvas.width = sizePx;
    canvas.height = sizePx;
    const centerX = sizePx / 2;
    const centerY = sizePx / 2;
    const plateSize = 218;
    const halfPlate = plateSize / 2;
    const cornerLen = 22;
    let time = 0;

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    function animate() {
      if (!ctx) return;
      ctx.clearRect(0, 0, sizePx, sizePx);
      const pulse = Math.sin(time * 1.8) * 0.5 + 0.5;

      const plateGradient = ctx.createLinearGradient(
        centerX - halfPlate, centerY - halfPlate,
        centerX + halfPlate, centerY + halfPlate
      );
      plateGradient.addColorStop(0, "rgba(255, 255, 255, 0.14)");
      plateGradient.addColorStop(0.55, "rgba(255, 255, 255, 0.07)");
      plateGradient.addColorStop(1, "rgba(255, 255, 255, 0.12)");
      drawRoundedRect(centerX - halfPlate, centerY - halfPlate, plateSize, plateSize, 26);
      ctx.fillStyle = plateGradient;
      ctx.fill();

      drawRoundedRect(centerX - halfPlate + 2, centerY - halfPlate + 2, plateSize - 4, plateSize - 4, 24);
      ctx.fillStyle = "rgba(8, 8, 8, 0.9)";
      ctx.fill();

      for (let i = 0; i < 8; i++) {
        const x = centerX + halfPlate + 18 + i * 12;
        const h = 24 + i * 9 + (Math.sin(time * 3.3 + i * 0.8) * 0.5 + 0.5) * 22;
        const y = centerY - h / 2;
        const barGradient = ctx.createLinearGradient(x, y, x, y + h);
        barGradient.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        barGradient.addColorStop(1, "rgba(160, 160, 160, 0.34)");
        ctx.strokeStyle = barGradient;
        ctx.lineWidth = 5.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
        ctx.stroke();
      }

      const logoImage = logoImageRef.current;
      if (logoReady && logoImage) {
        const logoSize = plateSize - 6;
        const logoX = centerX - logoSize / 2;
        const logoY = centerY - logoSize / 2;
        ctx.save();
        drawRoundedRect(logoX, logoY, logoSize, logoSize, 16);
        ctx.clip();
        ctx.globalCompositeOperation = "screen";
        ctx.filter = "brightness(2.8) contrast(2.35) saturate(0.75)";
        ctx.drawImage(logoImage, logoX, logoY, logoSize, logoSize);
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";
        ctx.restore();
      }

      const bracketAlpha = 0.55 + pulse * 0.35;
      ctx.strokeStyle = `rgba(255, 255, 255, ${bracketAlpha})`;
      ctx.lineWidth = 2.2;
      const x0 = centerX - halfPlate - 8;
      const x1 = centerX + halfPlate + 8;
      const y0 = centerY - halfPlate - 8;
      const y1 = centerY + halfPlate + 8;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + cornerLen); ctx.lineTo(x0, y0); ctx.lineTo(x0 + cornerLen, y0);
      ctx.moveTo(x1 - cornerLen, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + cornerLen);
      ctx.moveTo(x0, y1 - cornerLen); ctx.lineTo(x0, y1); ctx.lineTo(x0 + cornerLen, y1);
      ctx.moveTo(x1 - cornerLen, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - cornerLen);
      ctx.stroke();

      time += 0.03;
      animationRef.current = requestAnimationFrame(animate);
    }

    animate();
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isHovered, logoReady]);

  const cls =
    size === "sm" ? "logo-canvas logo-canvas-sm"
    : size === "xl" ? "logo-canvas logo-canvas-xl"
    : "logo-canvas";

  return (
    <div
      className="logo-wrap"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <canvas ref={canvasRef} className={cls} style={{ filter: isHovered ? "drop-shadow(0 0 20px rgba(255,255,255,0.25))" : "none" }} />
    </div>
  );
}
