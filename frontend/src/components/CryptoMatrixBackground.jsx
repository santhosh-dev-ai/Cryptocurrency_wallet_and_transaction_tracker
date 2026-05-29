import React, { useEffect, useRef } from 'react';

export default function CryptoMatrixBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;

    // Set canvas dimensions to full window size
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Configuration
    const gridSpacing = 40;
    const ticks = [];
    const maxTicks = 40;
    const assets = ['BTC', 'ETH', 'SOL', 'USDC', 'ADA', 'DOT', 'AVAX', 'NEAR', 'LINK'];

    // Wave paths config
    let waveOffset = 0;

    // Seed floating P&L ticks
    const createTick = (initialY = null) => {
      const asset = assets[Math.floor(Math.random() * assets.length)];
      const percent = (Math.random() * 8 - 3).toFixed(2);
      const isPositive = parseFloat(percent) >= 0;

      return {
        x: Math.random() * canvas.width,
        y: initialY !== null ? initialY : canvas.height + 50,
        vy: -(0.45 + Math.random() * 0.6), // Drifts upwards
        text: `${asset} ${isPositive ? '▲ +' : '▼ '}${percent}%`,
        color: isPositive ? 'rgba(0, 230, 57, ' : 'rgba(255, 75, 75, ',
        fontSize: Math.floor(12 + Math.random() * 5),
        opacity: 0.95
      };
    };

    // Populate initial ticks
    for (let i = 0; i < maxTicks; i++) {
      ticks.push(createTick(Math.random() * canvas.height));
    }

    // Animation Loop
    const draw = () => {
      // Clear canvas with very slight trail to create visual depth
      ctx.fillStyle = 'rgba(4, 4, 4, 0.2)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const now = Date.now();

      // 1. Draw Technical Grid Lines
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.015)';
      ctx.lineWidth = 0.5;

      // Vertical lines
      for (let x = 0; x < canvas.width; x += gridSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }

      // Horizontal lines
      for (let y = 0; y < canvas.height; y += gridSpacing) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // 2. Draw Moving Crypto Wave Charts (P&L Tickers)
      waveOffset += 0.003;
      ctx.lineWidth = 1;

      // Dark Slate Wave
      ctx.strokeStyle = 'rgba(120, 125, 130, 0.05)';
      ctx.beginPath();
      for (let x = 0; x < canvas.width; x++) {
        const y = canvas.height * 0.4 + Math.sin(x * 0.002 + waveOffset) * 80 + Math.cos(x * 0.005 - waveOffset) * 30;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Dark Charcoal Wave
      ctx.strokeStyle = 'rgba(60, 65, 70, 0.03)';
      ctx.beginPath();
      for (let x = 0; x < canvas.width; x++) {
        const y = canvas.height * 0.65 + Math.sin(x * 0.0015 - waveOffset * 0.8) * 110 + Math.cos(x * 0.003 + waveOffset) * 40;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 3. Draw & Animate drifting P&L ticks
      ticks.forEach((tick, index) => {
        tick.y += tick.vy;

        // Fade out as it reaches the top
        let currentOpacity = tick.opacity;
        if (tick.y < 150) {
          currentOpacity = tick.opacity * (tick.y / 150);
        }

        ctx.font = `${tick.fontSize}px "JetBrains Mono", monospace`;
        ctx.fillStyle = `${tick.color}${currentOpacity})`;
        ctx.fillText(tick.text, tick.x, tick.y);

        // Reset tick if it drifts off the screen
        if (tick.y < -20 || currentOpacity <= 0) {
          ticks[index] = createTick();
        }
      });

      // 4. Draw Digital Watermark
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(0, 245, 255, 0.03)';
      ctx.fillText(`PROTOCOL_FEED: VERIFIED_BLOCKS_SYNCED_${Math.round(now / 10000)}`, 20, canvas.height - 20);

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-[0.75] transition-opacity duration-1000"
      style={{ mixBlendMode: 'screen', backgroundColor: '#000000' }}
    />
  );
}
